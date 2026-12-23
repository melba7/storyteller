// LOFI-FORK: tests for the place of a book on the shelves and on the Continue card (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { continueCard, shownProgress } from "@/apple-look/continueCard"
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
const { listenerMiddleware } =
  await import("@/store/listeners/listenerMiddleware")
const { localApi } = await import("@/store/localApi")
await import("./shelfPlaces")

const sea = "sea" as UUID
const salt = "salt" as UUID
const at = (part: number) =>
  ({
    href: "page.xhtml",
    type: "text",
    locations: { totalProgression: part },
  }) as ReadiumLocator

describe("the places on the shelves", () => {
  let store: ReturnType<typeof makeStore>
  const makeStore = () =>
    configureStore({
      reducer: { [localApi.reducerPath]: localApi.reducer },
      middleware: (getDefault) =>
        getDefault({ immutableCheck: false, serializableCheck: false })
          .prepend(listenerMiddleware.middleware)
          .concat(localApi.middleware),
    })
  const read = async (bookUuid: UUID, part: number) => {
    await store.dispatch(
      localApi.endpoints.updatePosition.initiate({
        bookUuid,
        locator: at(part),
        timestamp: Date.now(),
      }),
    )
    await vi.advanceTimersByTimeAsync(10)
  }
  /** The book on the Continue card with its line, from the list that Books home has. */
  const card = () => {
    const books = localApi.endpoints.listBooks.select()(store.getState()).data
    const shown = continueCard(books ?? [])
    return shown && [shown.book.uuid, shownProgress(shown.book)?.line]
  }

  beforeEach(async () => {
    vi.useFakeTimers({ now: 1_000_000 })
    const db = await openBooksDatabase(migrations as never)
    phone.db = db
    for (const [uuid, timestamp] of [
      [sea, 2000],
      [salt, 1000],
    ] as const) {
      const of = { uuid: `${uuid}-1`, bookUuid: uuid }
      await db
        .insertInto("book")
        .values({ uuid, title: uuid } as never)
        .execute()
      await db
        .insertInto("ebook")
        .values({ ...of, downloadStatus: "DOWNLOADED" } as never)
        .execute()
      await db
        .insertInto("position")
        .values({ ...of, locator: JSON.stringify(at(0.2)), timestamp } as never)
        .execute()
    }
    store = makeStore()
    await store.dispatch(localApi.endpoints.listBooks.initiate())
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("puts the book on the card that is read now", async () => {
    expect(card()).toEqual([sea, "20%"])
    await read(salt, 0.6)
    expect(card()).toEqual([salt, "60%"])
  })

  it("follows a book that is read on, but not with every sentence", async () => {
    await read(sea, 0.3)
    expect(card()).toEqual([sea, "30%"])
    await read(sea, 0.4)
    await read(sea, 0.5)
    expect(card()).toEqual([sea, "30%"])
    await vi.advanceTimersByTimeAsync(30_000)
    expect(card()).toEqual([sea, "50%"])
  })

  it("does not wait for the old time when the phone's clock is set back", async () => {
    await read(sea, 0.3)
    vi.setSystemTime(Date.now() - 600_000)
    await read(sea, 0.5)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(card()).toEqual([sea, "50%"])
  })

  it("keeps the last place of the book before", async () => {
    await read(sea, 0.3)
    await read(sea, 0.4)
    await read(salt, 0.6)
    const books = localApi.endpoints.listBooks.select()(store.getState()).data
    const parts = books?.map(({ uuid, position }) => [
      uuid,
      position?.locator.locations?.totalProgression,
    ])
    expect(parts).toEqual(
      expect.arrayContaining([
        [sea, 0.4],
        [salt, 0.6],
      ]),
    )
  })
})
