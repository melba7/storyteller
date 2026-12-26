// What a sync does with books that left the server, what stays of a server's covers, and what goes
// with a book that is removed.
import { configureStore } from "@reduxjs/toolkit"
import { type Kysely } from "kysely"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { type DB } from "@/database/schema"
import { type UUID } from "@/uuid"

import { openBooksDatabase } from "./testing/booksDatabase"

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return {
    db: null as unknown,
    /** The covers in the phone's image cache, which iOS may empty at any time. */
    covers: new Map<string, string>(),
    copies: [] as { from: string; to: string }[],
    files: new Set<string>(),
    /** What the audio player was told. */
    player: [] as string[],
  }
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
vi.mock("expo-file-system", () => {
  class Entry {
    constructor(readonly uri: string) {}
    get exists() {
      return [...phone.files].some((file) => file.startsWith(this.uri))
    }
    get parentDirectory() {
      return new Entry(this.uri.replace(/[^/]*\/?$/, ""))
    }
    list() {
      return [...phone.files]
        .filter((file) => file.startsWith(this.uri))
        .map((file) => new Entry(file))
    }
  }
  return { Directory: Entry, File: Entry }
})
vi.mock("expo-file-system/legacy", () => ({
  documentDirectory: "file:///docs/",
  copyAsync: (copy: { from: string; to: string }) => {
    phone.copies.push(copy)
    return Promise.resolve()
  },
  deleteAsync: (uri: string) => {
    phone.files.delete(uri)
    return Promise.resolve()
  },
  getInfoAsync: () => Promise.resolve({ exists: true }),
}))
vi.mock("expo-image", () => ({
  Image: {
    clearDiskCache: () => Promise.resolve(true),
    getCachePathAsync: (url: string) =>
      Promise.resolve(phone.covers.get(url) ?? null),
    prefetch: () => Promise.resolve(true),
  },
}))
vi.mock("expo-secure-store", () => ({
  deleteItemAsync: () => Promise.resolve(),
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
vi.mock("@/modules/readium", () => ({
  Storyteller: {
    pause: () => Promise.resolve(phone.player.push("pause")),
    unload: () => Promise.resolve(phone.player.push("unload")),
  },
}))
vi.mock("@/store/persistence/fonts", () => ({
  listCustomFontUrls: () => Promise.resolve([]),
  parseCustomFont: () => null,
}))
vi.mock("@/uuid", () => ({ randomUUID: () => crypto.randomUUID() }))

const { migrations } = await import("@/migrations/migrations")
const books = await import("@/database/books")
const { listenerMiddleware } =
  await import("@/store/listeners/listenerMiddleware")
const { localApi } = await import("@/store/localApi")
const { getCoverUrl, serverApi } = await import("@/store/serverApi")
await import("@/store/listeners/listBooksListener")
await import("@/store/listeners/playerListeners")
await import("@/store/listeners/serverListeners")
const { bookshelfSlice } = await import("@/store/slices/bookshelfSlice")

const HOME = "home" as UUID
let db: Kysely<DB>
let store: ReturnType<typeof openStore>

function openStore() {
  return configureStore({
    reducer: {
      bookshelf: bookshelfSlice.reducer,
      [localApi.reducerPath]: localApi.reducer,
      [serverApi.reducerPath]: serverApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: false,
        immutableCheck: false,
      }).concat([
        listenerMiddleware.middleware,
        localApi.middleware,
        serverApi.middleware,
      ]),
  })
}

const uuid = (title: string) => title as UUID

/** A book the way the server lists it. */
const listed = (title: string, extra: object = {}) => ({
  uuid: title,
  id: null,
  title,
  updatedAt: "2026-01-01",
  createdAt: "2026-01-01",
  authors: [],
  narrators: [],
  creators: [],
  series: [],
  tags: [],
  collections: [],
  status: null,
  position: null,
  ebook: { uuid: `${title}-ebook`, createdAt: "2026-01-01", cover: null },
  audiobook: null,
  readaloud: null,
  ...extra,
})

/** Pulls down the home screen: the server lists these books. */
async function sync(...serverBooks: object[]) {
  vi.stubGlobal("fetch", () =>
    Promise.resolve(
      new Response(JSON.stringify(serverBooks), {
        headers: { "Content-Type": "application/json" },
      }),
    ),
  )
  await store
    .dispatch(
      serverApi.endpoints.listBooks.initiate(
        { serverUuid: HOME },
        { forceRefetch: true },
      ),
    )
    .unwrap()
  // The listener is done once it has written down what the server listed.
  await vi.waitFor(async () => {
    const { lastListBooksResponse } = await db
      .selectFrom("server")
      .select("lastListBooksResponse")
      .where("uuid", "=", HOME)
      .executeTakeFirstOrThrow()
    expect(lastListBooksResponse).toEqual(serverBooks)
  })
}

const downloaded = (title: string) =>
  db
    .updateTable("ebook")
    .set({ downloadStatus: "DOWNLOADED" })
    .where("bookUuid", "=", uuid(title))
    .execute()

const shelf = async () =>
  (await books.getBooks())
    .map(({ title, serverUuid }) => ({ title, serverUuid }))
    .sort((a, b) => a.title.localeCompare(b.title))

beforeEach(async () => {
  phone.covers.clear()
  phone.copies.length = 0
  phone.files.clear()
  phone.player.length = 0
  db = await openBooksDatabase(migrations as never)
  phone.db = db
  store = openStore()
  await db
    .insertInto("server")
    .values({ uuid: HOME, baseUrl: "https://home" })
    .execute()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("a book that left the server", () => {
  it("goes when nothing of it is on the phone", async () => {
    await sync(listed("One"), listed("Two"))
    await sync(listed("Two"))
    expect(await shelf()).toEqual([{ title: "Two", serverUuid: HOME }])
  })

  it("stays when it is downloaded", async () => {
    await sync(listed("One"), listed("Two"))
    await downloaded("One")
    await sync(listed("Two"))
    expect(await shelf()).toContainEqual({ title: "One", serverUuid: null })
  })

  it("stays when it has a bookmark", async () => {
    await sync(listed("One"), listed("Two"))
    await db
      .insertInto("bookmark")
      .values({
        uuid: uuid("mark"),
        bookUuid: uuid("One"),
        locator: "{}",
      } as never)
      .execute()
    await sync(listed("Two"))
    expect(await shelf()).toContainEqual({ title: "One", serverUuid: null })
  })

  it("belongs to the server again when it comes back", async () => {
    await sync(listed("One"), listed("Two"))
    await downloaded("One")
    await sync(listed("Two"))
    await sync(listed("One"), listed("Two"))
    expect(await shelf()).toEqual([
      { title: "One", serverUuid: HOME },
      { title: "Two", serverUuid: HOME },
    ])
    expect((await books.getBook(uuid("One")))?.ebook?.downloadStatus).toBe(
      "DOWNLOADED",
    )
  })
})

describe("a book that the server merged into another", () => {
  it("stays on the phone beside the other, which has its text now", async () => {
    await sync(listed("One"), listed("Two", { ebook: null }))
    await downloaded("One")
    const merged = listed("Two", { ebook: listed("One").ebook })
    await sync(merged)
    expect(await shelf()).toEqual([
      { title: "One", serverUuid: null },
      { title: "Two", serverUuid: HOME },
    ])
    expect((await books.getBook(uuid("One")))?.ebook?.downloadStatus).toBe(
      "DOWNLOADED",
    )
    expect((await books.getBook(uuid("Two")))?.ebook?.downloadStatus).toBe(
      "NONE",
    )
    await sync(merged, listed("Three"))
    expect(await shelf()).toHaveLength(3)
  })
})

describe("the open pages of the library", () => {
  it("are read again when a sync changed something", async () => {
    await sync(listed("One"))
    const page = store.dispatch(
      localApi.endpoints.getBook.initiate({ uuid: uuid("One") }),
    )
    await page
    await sync(listed("One", { title: "One, second edition" }))
    await vi.waitFor(() => {
      const { data } = localApi.endpoints.getBook.select({ uuid: uuid("One") })(
        store.getState(),
      )
      expect(data?.title).toBe("One, second edition")
    })
    page.unsubscribe()
  })
})

describe("the cover of a book that stays without its server", () => {
  const cached = "/var/cache/1.jpg"
  const coverOf = (book: string) =>
    getCoverUrl(
      "https://home",
      {
        uuid: uuid(book),
        textCoverSha256: null,
        audioCoverSha256: null,
        serverUpdatedAt: "2026-01-01",
      },
      "text",
    )

  it("is copied out of the image cache when the book left the server", async () => {
    await sync(listed("One"), listed("Two"))
    await downloaded("One")
    phone.covers.set(coverOf("One"), cached)
    await sync(listed("Two"))
    expect(phone.copies).toContainEqual({
      from: "file:///var/cache/1.jpg",
      to: "file:///docs/books/covers/One.jpg",
    })
    expect((await books.getBook(uuid("One")))?.ebookCoverUrl).toBe(
      "books/covers/One.jpg",
    )
  })

  it("is copied out of the image cache when the server is removed", async () => {
    await sync(listed("One"))
    await downloaded("One")
    phone.covers.set(coverOf("One"), cached)
    await store.dispatch(
      localApi.endpoints.deleteServer.initiate({ uuid: HOME }),
    )
    await vi.waitFor(async () => {
      expect((await books.getBook(uuid("One")))?.ebookCoverUrl).toBe(
        "books/covers/One.jpg",
      )
    })
  })
})

describe("a book that is removed", () => {
  const remove = (
    title: string,
    deleteRecord: boolean,
    format: "ebook" | "readaloud" = "ebook",
  ) =>
    store.dispatch(
      localApi.endpoints.deleteBook.initiate({
        bookUuid: uuid(title),
        format,
        deleteRecord,
      }),
    )

  it("takes its cover along when it was imported", async () => {
    const covers = "file:///docs/books/covers/"
    phone.files.add(`${covers}One.png`).add(`${covers}Two.png`)
    await db
      .insertInto("book")
      .values({ uuid: uuid("One"), title: "One" })
      .execute()
    await remove("One", true)
    expect(await shelf()).toEqual([])
    expect([...phone.files]).toEqual([`${covers}Two.png`])
  })

  it("keeps its cover when only its download goes", async () => {
    const cover = "file:///docs/books/covers/One.png"
    phone.files.add(cover)
    await sync(listed("One"))
    await remove("One", false)
    expect(await shelf()).toHaveLength(1)
    expect([...phone.files]).toEqual([cover])
  })

  it("stops playing when the files it plays from go", async () => {
    await sync(listed("One"), listed("Two"))
    store.dispatch(
      bookshelfSlice.actions.bookOpened({
        bookUuid: uuid("One"),
        format: "readaloud",
      }),
    )
    await remove("Two", false, "readaloud")
    await remove("One", false, "ebook")
    expect(phone.player).toEqual([])
    await remove("One", false, "readaloud")
    await vi.waitFor(() => {
      expect(phone.player).toEqual(["pause", "unload"])
    })
  })
})
