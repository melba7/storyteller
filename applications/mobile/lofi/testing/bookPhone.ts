// LOFI-FORK: a phone with the app's own Books database and store for tests, and a server with web's
// rules for places and statuses (see FORK.md). Import this file before anything of the app.
import { configureStore } from "@reduxjs/toolkit"
import { type Kysely } from "kysely"
import { vi } from "vitest"

import { type DB } from "@/database/schema"
import { type UUID } from "@/uuid"

import { executeRaw, openBooksDatabase } from "./booksDatabase"

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return {
    db: null as unknown,
    // Not "active", or the app would send by itself every three seconds.
    app: { currentState: "background" },
    kept: new Map<string, string>(),
  }
})
vi.mock("@/database/db", () => ({
  get db() {
    return phone.db
  },
  rawDb: {
    execute: (query: string, values: unknown[]) =>
      executeRaw(phone.db as Kysely<DB>, query, values),
    reactiveExecute: () => () => {},
    flushPendingReactiveQueries: () => Promise.resolve(),
  },
}))
vi.mock("react-native", () => ({
  AppState: phone.app,
  Platform: { OS: "ios" },
}))
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: (key: string) => Promise.resolve(phone.kept.get(key) ?? null),
    setItem: (key: string, value: string) => {
      phone.kept.set(key, value)
      return Promise.resolve()
    },
  },
}))
vi.mock("expo", () => ({ requireNativeModule: () => ({}) }))
vi.mock("expo-crypto", () => ({}))
vi.mock("expo-file-system", () => ({ Directory: class {}, File: class {} }))
vi.mock("expo-file-system/legacy", () => ({
  documentDirectory: "file:///",
  deleteAsync: () => Promise.resolve(),
  getInfoAsync: () => Promise.resolve({ exists: false }),
}))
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
  logger: { debug() {}, error() {}, info() {}, trace() {}, warn() {} },
}))
vi.mock("@/modules/readium", () => ({
  Storyteller: {},
  areLocatorsEqual: (one: unknown, two: unknown) =>
    JSON.stringify(one) === JSON.stringify(two),
}))
vi.mock("@/store/persistence/fonts", () => ({
  listCustomFontUrls: () => Promise.resolve([]),
  parseCustomFont: () => null,
}))
vi.mock("@/uuid", () => ({ randomUUID: () => crypto.randomUUID() }))

export const HOME = "home" as UUID
export const app = phone.app
/** What the app keeps in AsyncStorage. */
export const kept = phone.kept

export async function openPhone(): Promise<Kysely<DB>> {
  const { migrations } = await import("@/migrations/migrations")
  const db = await openBooksDatabase(migrations as never)
  phone.db = db
  await db
    .insertInto("server")
    .values({ uuid: HOME, baseUrl: "https://home" })
    .execute()
  return db
}

export async function openStore() {
  const { listenerMiddleware } =
    await import("@/store/listeners/listenerMiddleware")
  const { localApi } = await import("@/store/localApi")
  const { serverApi } = await import("@/store/serverApi")
  const { bookshelfSlice } = await import("@/store/slices/bookshelfSlice")
  await import("@/store/listeners/listBooksListener")
  await import("@/store/listeners/syncListeners")
  await import("@/lofi/statusFollowsPlace")
  await import("@/apple-look/bookcase/hiddenBooks")
  return configureStore({
    reducer: {
      bookshelf: bookshelfSlice.reducer,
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
}

export interface Place {
  locator: object
  timestamp: number
}
export interface BookThere {
  uuid: UUID
  title: string
  status: { name: string } | null
  position: Place | null
}

/** Asks the server for its books and waits until they are written down. */
export async function listBooks(store: Awaited<ReturnType<typeof openStore>>) {
  const { serverApi } = await import("@/store/serverApi")
  const { booksAreComing } = await import("@/store/listeners/listBooksListener")
  await store
    .dispatch(
      serverApi.endpoints.listBooks.initiate(
        { serverUuid: HOME },
        { forceRefetch: true },
      ),
    )
    .unwrap()
  await vi.waitFor(() => {
    if (booksAreComing(HOME, store.dispatch)) throw new Error("not yet")
  })
}

/** A place `part` of the way through a book, from 0 to 1. */
export const at = (part: number) => ({
  href: "a.mp3",
  type: "audio/mpeg",
  locations: { totalProgression: part },
})

const STATUSES = ["To read", "Reading", "Read"].map((name) => ({
  uuid: `there-${name}`,
  name,
}))
const json = (what: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(what), {
    status,
    headers: { "Content-Type": "application/json" },
  })

/** Answers as applications/web/src/database/positions.ts does, and says what it was asked. */
export function bookServer(books: BookThere[]) {
  const asked: string[] = []
  const there = { silent: false, slow: 0 }
  let lists = 0
  vi.stubGlobal(
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init)
      const [, uuid, what] =
        /\/books\/([^/]+)\/(\w+)/.exec(new URL(request.url).pathname) ?? []
      asked.push(`${request.method} ${uuid ?? "list"}`)
      if (there.silent) throw new TypeError("Network request failed")
      await new Promise((resolve) => setTimeout(resolve, there.slow))
      if (request.url.endsWith("/statuses")) return json(STATUSES)
      const book = books.find((it) => it.uuid === uuid)
      if (!book) {
        lists += 1
        return json(
          books.map((it) => ({
            ...it,
            createdAt: "2026-01-01",
            updatedAt: `list ${lists}`,
            authors: [],
            narrators: [],
            creators: [],
            series: [],
            tags: [],
            collections: [],
            position: it.position && { uuid: `at-${it.uuid}`, ...it.position },
            ebook: null,
            audiobook: { uuid: `sound-${it.uuid}`, createdAt: "2026-01-01" },
            readaloud: null,
          })),
        )
      }
      if (what !== "positions") return json(null)
      if (request.method === "GET")
        return book.position ? json(book.position) : json({}, 404)
      const { locator, timestamp } = (await request.json()) as Place & {
        locator: ReturnType<typeof at>
      }
      const { position } = book
      if (position && position.timestamp > timestamp) return json({}, 409)
      if (position?.timestamp === timestamp) return json(null, 204)
      book.position = { locator, timestamp }
      const part = locator.locations.totalProgression
      if (book.status && part >= 0.98) book.status = { name: "Read" }
      else if (book.status?.name === "To read")
        book.status = { name: "Reading" }
      return json(null, 204)
    },
  )
  return { asked, there }
}
