// LOFI-FORK: tests for the status of a book that is begun or finished on the phone (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { type Kysely } from "kysely"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type DB } from "@/database/schema"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { type UUID } from "@/uuid"

import { openBooksDatabase } from "./testing/booksDatabase"

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return { db: null as unknown }
})
vi.mock("@/database/db", () => ({
  get db() {
    return phone.db
  },
  rawDb: { reactiveExecute: () => () => {} },
}))
vi.mock("react-native", () => ({ Platform: { OS: "ios" } }))
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: () => Promise.resolve(null) },
}))
vi.mock("expo", () => ({ requireNativeModule: () => ({}) }))
vi.mock("expo-crypto", () => ({}))
vi.mock("expo-file-system", () => ({ Directory: class {}, File: class {} }))
vi.mock("expo-file-system/legacy", () => ({ documentDirectory: "file:///" }))
vi.mock("expo-image", () => ({ Image: {} }))
vi.mock("expo-secure-store", () => ({}))
vi.mock("@/legacy/persistence/books", () => ({
  readBookIds: () => Promise.resolve([]),
}))
vi.mock("@/legacy/persistence/files", () => ({}))
vi.mock("@/legacy/persistence/preferences", () => ({
  readGlobalPreferences: () => Promise.resolve(null),
}))
vi.mock("@/logger", () => ({
  logger: { debug() {}, error() {}, info() {}, trace() {} },
}))
vi.mock("@/modules/readium", () => ({ Storyteller: {} }))
vi.mock("@/store/persistence/fonts", () => ({
  listCustomFontUrls: () => Promise.resolve([]),
  parseCustomFont: () => null,
}))
vi.mock("@/uuid", () => ({ randomUUID: () => crypto.randomUUID() }))

const { migrations } = await import("@/migrations/migrations")
const { getStatusByName } = await import("@/database/statuses")
const { databaseReady } = await import("@/store/actions")
const { listenerMiddleware } =
  await import("@/store/listeners/listenerMiddleware")
const { localApi } = await import("@/store/localApi")
const { statusAt } = await import("./statusFollowsPlace")

const HELL = "hell" as UUID
const at = (part: number) =>
  ({
    href: "page.xhtml",
    type: "text",
    locations: { totalProgression: part },
  }) as ReadiumLocator

let db: Kysely<DB>
let store: ReturnType<typeof openStore>
const openStore = () =>
  configureStore({
    reducer: { [localApi.reducerPath]: localApi.reducer },
    middleware: (getDefault) =>
      getDefault({ immutableCheck: false, serializableCheck: false })
        .prepend(listenerMiddleware.middleware)
        .concat(localApi.middleware),
  })

/** A book that came from Files, or from a server, with its place and its status. */
async function add(place: number, status = "To read", server?: UUID) {
  if (server)
    await db
      .insertInto("server")
      .values({ uuid: server, baseUrl: "https://home" })
      .execute()
  const of = { uuid: "1", bookUuid: HELL }
  await db
    .insertInto("book")
    .values({ uuid: HELL, title: "Hell", serverUuid: server ?? null })
    .execute()
  await db
    .insertInto("position")
    .values({
      ...of,
      locator: JSON.stringify(at(place)),
      timestamp: 1,
    } as never)
    .execute()
  const { uuid: statusUuid } = await getStatusByName(status)
  await db
    .insertInto("bookToStatus")
    .values({ ...of, statusUuid } as never)
    .execute()
  await store.dispatch(localApi.endpoints.listBooks.initiate())
}
const read = (part: number) =>
  store.dispatch(
    localApi.endpoints.updatePosition.initiate({
      bookUuid: HELL,
      locator: at(part),
      timestamp: Date.now(),
    }),
  )
/** What Books home shows, which reads the books again when one changes its row. */
const shown = () =>
  localApi.endpoints.listBooks.select()(store.getState()).data?.[0]?.status
    ?.name
const becomes = (status: string) =>
  vi.waitFor(() => {
    expect(shown()).toBe(status)
  })
/** Long enough for a change that must not come. */
const stays = async (status: string) => {
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(shown()).toBe(status)
}

beforeEach(async () => {
  db = await openBooksDatabase(migrations as never)
  phone.db = db
  store = openStore()
})

describe("a book that is read on the phone", () => {
  it("is being read from its first page turn, and read at its end", async () => {
    await add(0)
    await read(0.01)
    await becomes("Reading")
    await read(0.99)
    await becomes("Read")
  })

  it("is not begun by being opened", async () => {
    await add(0)
    await read(0)
    await stays("To read")
  })

  it("is marked for a server's book too, which its server does the same way", async () => {
    await add(0, "To read", "home" as UUID)
    await read(0.01)
    await becomes("Reading")
    const { dirty } = await db
      .selectFrom("bookToStatus")
      .select("dirty")
      .executeTakeFirstOrThrow()
    expect(dirty).toBe("false")
  })
})

describe("a book from Files that was begun before the app marked it", () => {
  it("is being read when the app starts", async () => {
    await add(0.09)
    store.dispatch(databaseReady())
    await becomes("Reading")
  })

  it("stays where the reader has put it", async () => {
    await add(0.09)
    const { uuid: statusUuid } = await getStatusByName("To read")
    await store.dispatch(
      localApi.endpoints.updateStatus.initiate({ bookUuid: HELL, statusUuid }),
    )
    store.dispatch(databaseReady())
    await stays("To read")
  })

  it("is left alone when it is a server's, which has the last word", async () => {
    await add(0.09, "To read", "home" as UUID)
    store.dispatch(databaseReady())
    await stays("To read")
  })
})

describe("the status for a place", () => {
  it("is the server's rule", () => {
    expect(statusAt("To read", 0)).toBeNull()
    expect(statusAt("To read", 0.5)).toBe("Reading")
    expect(statusAt("Reading", 0.5)).toBeNull()
    expect(statusAt("Reading", 0.98)).toBe("Read")
    expect(statusAt("To read", 1)).toBe("Read")
  })

  it("leaves a finished book finished that is opened again", () => {
    expect(statusAt("Read", 0.1)).toBeNull()
    expect(statusAt("Read", 1)).toBeNull()
  })
})
