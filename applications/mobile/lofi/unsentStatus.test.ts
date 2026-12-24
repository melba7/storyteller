// LOFI-FORK: tests for a reading status that is changed on the phone while the server can't be
// reached, and for books that the phone marks by itself (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { type Kysely } from "kysely"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { type DB } from "@/database/schema"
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
vi.mock("react-native", () => ({
  // Not "active", or the app would send by itself every three seconds.
  AppState: { currentState: "background" },
  Platform: { OS: "ios" },
}))
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: () => Promise.resolve(null) },
}))
vi.mock("expo", () => ({ requireNativeModule: () => ({}) }))
vi.mock("expo-crypto", () => ({}))
vi.mock("expo-file-system", () => ({ Directory: class {}, File: class {} }))
vi.mock("expo-file-system/legacy", () => ({ documentDirectory: "file:///" }))
vi.mock("expo-image", () => ({
  Image: { prefetch: () => Promise.resolve(true) },
}))
vi.mock("expo-secure-store", () => ({
  getItemAsync: () => Promise.resolve("token"),
}))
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
const { getBook } = await import("@/database/books")
const { getDirtyStatuses, getStatusByName } =
  await import("@/database/statuses")
const { listenerMiddleware } =
  await import("@/store/listeners/listenerMiddleware")
const { localApi } = await import("@/store/localApi")
const { serverApi } = await import("@/store/serverApi")
const { syncPositions } = await import("@/store/listeners/positionSyncListener")
await import("@/store/listeners/listBooksListener")

const HOME = "home" as UUID
const REDWOOD = "redwood" as UUID
/** The server's own statuses, which have other ids than the phone's. */
const THERE = ["To read", "Reading", "Read"].map((name) => ({
  uuid: `there-${name}`,
  name,
}))

let db: Kysely<DB>
let store: ReturnType<typeof openStore>
/** What the server says about the book, and what it was sent. */
let there: { status: string; subtitle: string }
let sent: string[]
let listsMade: number
/** While this is not done, the server's list of books is on its way. */
let onItsWay: Promise<void>
/** What happens on the phone while the server hears of a status. */
let meanwhile: () => Promise<unknown>

const openStore = () =>
  configureStore({
    reducer: {
      [localApi.reducerPath]: localApi.reducer,
      [serverApi.reducerPath]: serverApi.reducer,
    },
    middleware: (getDefault) =>
      getDefault({ serializableCheck: false, immutableCheck: false }).concat([
        listenerMiddleware.middleware,
        localApi.middleware,
        serverApi.middleware,
      ]),
  })

const json = (what: unknown) =>
  new Response(JSON.stringify(what), {
    headers: { "Content-Type": "application/json" },
  })

async function server(input: RequestInfo | URL, init?: RequestInit) {
  const request = new Request(input, init)
  const { pathname } = new URL(request.url)
  if (request.method === "PUT") {
    const { status } = (await request.json()) as { status: string }
    await meanwhile()
    there.status = THERE.find(({ uuid }) => uuid === status)!.name
    sent.push(there.status)
    return json(null)
  }
  if (pathname === "/api/v2/statuses") return json(THERE)
  listsMade += 1
  const list = [
    {
      uuid: REDWOOD,
      title: "Redwood",
      subtitle: there.subtitle,
      createdAt: "2026-01-01",
      updatedAt: "2026-01-01",
      authors: [],
      narrators: [],
      creators: [],
      series: [],
      tags: [],
      collections: [],
      position: null,
      status: { name: there.status },
      ebook: { uuid: "redwood-ebook", createdAt: "2026-01-01" },
      audiobook: null,
      readaloud: null,
    },
  ]
  await onItsWay
  return json(list)
}

const askForBooks = () =>
  store
    .dispatch(
      serverApi.endpoints.listBooks.initiate(
        { serverUuid: HOME },
        { forceRefetch: true },
      ),
    )
    .unwrap()
/** Pulls down Books home, until what the server listed is written down. */
async function sync() {
  await askForBooks()
  await vi.waitFor(async () => {
    expect((await getBook(REDWOOD))?.subtitle).toBe(there.subtitle)
  })
}
const mark = async (name: string) =>
  store.dispatch(
    localApi.endpoints.updateStatus.initiate({
      bookUuid: REDWOOD,
      statusUuid: (await getStatusByName(name)).uuid,
    }),
  )
/** Changes it while nobody can be reached, until the phone has given up telling the server. */
async function markOffline(name: string) {
  const reach = vi.fn(() => Promise.reject(new TypeError("No network")))
  vi.stubGlobal("fetch", reach)
  await mark(name)
  await vi.waitFor(() => {
    expect(reach).toHaveBeenCalled()
  })
  vi.stubGlobal("fetch", server)
}
const onPhone = async () => (await getBook(REDWOOD))?.status?.name

beforeEach(async () => {
  there = { status: "Reading", subtitle: "One" }
  sent = []
  listsMade = 0
  onItsWay = Promise.resolve()
  meanwhile = () => Promise.resolve()
  vi.stubGlobal("fetch", server)
  db = await openBooksDatabase(migrations as never)
  phone.db = db
  store = openStore()
  await db
    .insertInto("server")
    .values({ uuid: HOME, baseUrl: "https://home" })
    .execute()
  await sync()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("a status that is changed on the phone", () => {
  it("comes from the server as long as the phone has not changed it", async () => {
    expect(await onPhone()).toBe("Reading")
    there = { status: "Read", subtitle: "Two" }
    await sync()
    expect(await onPhone()).toBe("Read")
  })

  it("stays when the server was not told yet, and is told then", async () => {
    await markOffline("Read")
    there.subtitle = "Two"
    await sync()
    expect(await onPhone()).toBe("Read")

    await syncPositions(store.dispatch)
    expect(sent).toEqual(["Read"])
    there.subtitle = "Three"
    await sync()
    expect(await onPhone()).toBe("Read")
  })

  it("is not taken back by a list that the server made before it was told", async () => {
    await markOffline("Read")
    there.subtitle = "Two"
    let arrive = () => {}
    onItsWay = new Promise((resolve) => {
      arrive = resolve
    })
    const list = askForBooks()
    await syncPositions(store.dispatch)
    expect(sent).toEqual([])
    arrive()
    await list
    await syncPositions(store.dispatch)
    await vi.waitFor(async () => {
      expect((await getBook(REDWOOD))?.subtitle).toBe("Two")
    })
    expect(await onPhone()).toBe("Read")
    await vi.waitFor(async () => {
      await syncPositions(store.dispatch)
      expect(sent).toEqual(["Read"])
    })
    expect(await onPhone()).toBe("Read")
  })

  it("is not taken back by a list that was asked for while the server was told", async () => {
    await markOffline("Read")
    there.subtitle = "Two"
    let arrive = () => {}
    let list: ReturnType<typeof askForBooks> | undefined
    meanwhile = () => {
      if (list) return Promise.resolve()
      onItsWay = new Promise((resolve) => {
        arrive = resolve
      })
      list = askForBooks()
      return vi.waitFor(() => {
        expect(listsMade).toBe(2)
      })
    }
    await syncPositions(store.dispatch)
    arrive()
    await list
    await vi.waitFor(async () => {
      expect((await getBook(REDWOOD))?.subtitle).toBe("Two")
    })
    expect(await onPhone()).toBe("Read")
    await vi.waitFor(async () => {
      await syncPositions(store.dispatch)
      expect(await getDirtyStatuses()).toEqual([])
    })
    expect(there.status).toBe("Read")
  })

  it("is sent too when it is changed again while the server hears of the first", async () => {
    await markOffline("Read")
    let changed = false
    meanwhile = async () => {
      if (changed) return
      changed = true
      const { uuid: statusUuid } = await getStatusByName("To read")
      await db.updateTable("bookToStatus").set({ statusUuid }).execute()
    }
    await syncPositions(store.dispatch)
    await syncPositions(store.dispatch)
    expect(sent).toEqual(["Read", "To read"])
    expect(await getDirtyStatuses()).toEqual([])
  })
})
