// The Books download queue: what happens to a download that the app's end, a failure, a cancel
// or a second tap interrupts.
import { configureStore } from "@reduxjs/toolkit"
import { type Kysely } from "kysely"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type DB } from "@/database/schema"
import { type UUID } from "@/uuid"

import { openBooksDatabase } from "./testing/booksDatabase"

type Progress = (data: {
  totalBytesWritten: number
  totalBytesExpectedToWrite: number
}) => void

/** A download the app asked the system for. The test decides how it goes. */
type Transfer = {
  url: string
  progress: Progress
  end: (status: number) => void
  fail: (error: Error) => void
  stopped: boolean
}

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return {
    db: null as unknown,
    transfers: [] as unknown[],
    files: new Set<string>(),
    awake: new Set<string>(),
    /** Set by a test that wants to act while a book is unpacked. */
    unpacking: null as null | (() => Promise<void>),
  }
})
const transfers = phone.transfers as Transfer[]

vi.mock("@/database/db", () => ({
  get db() {
    return phone.db
  },
  rawDb: { flushPendingReactiveQueries: () => Promise.resolve() },
}))
vi.mock("react-native", () => ({ Platform: { OS: "ios" } }))
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: () => Promise.resolve(null) },
}))
vi.mock("expo", () => ({ requireNativeModule: () => ({}) }))
vi.mock("expo-crypto", () => ({}))
vi.mock("expo-image", () => ({
  Image: { clearDiskCache: () => Promise.resolve(true) },
}))
vi.mock("expo-secure-store", () => ({
  getItemAsync: () => Promise.resolve("token"),
}))
vi.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: (tag: string) => {
    phone.awake.add(tag)
    return Promise.resolve()
  },
  deactivateKeepAwake: (tag: string) => {
    phone.awake.delete(tag)
    return Promise.resolve()
  },
}))
vi.mock("expo-file-system", () => {
  class Entry {
    uri: string
    constructor(base: string | Entry, name = "") {
      this.uri = typeof base === "string" ? base + name : base.uri + name
    }
    get exists() {
      return phone.files.has(this.uri)
    }
    create() {
      phone.files.add(this.uri)
    }
    delete() {
      phone.files.delete(this.uri)
    }
    get parentDirectory() {
      return new Entry(this.uri.replace(/[^/]*\/?$/, ""))
    }
    text() {
      return Promise.resolve('{"readingOrder":[]}')
    }
  }
  return { Directory: Entry, File: Entry }
})
vi.mock("expo-file-system/legacy", () => ({
  documentDirectory: "file:///docs/",
  createDownloadResumable: (
    url: string,
    uri: string,
    _options: unknown,
    progress: Progress,
  ) => ({
    downloadAsync: () =>
      new Promise((resolve, reject) => {
        const transfer: Transfer = {
          url,
          progress,
          end: (status) => {
            phone.files.add(uri)
            resolve({ status, uri })
          },
          fail: reject,
          stopped: false,
        }
        phone.transfers.push(Object.assign(transfer, { resolve }))
      }),
    cancelAsync: () => {
      for (const each of phone.transfers as (Transfer & {
        resolve: (value: undefined) => void
      })[]) {
        if (each.url !== url) continue
        each.stopped = true
        each.resolve(undefined)
      }
      return Promise.resolve()
    },
  }),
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
  Storyteller: { getOverlayClips: () => Promise.resolve([]) },
  buildAudiobookManifest: () => Promise.resolve({ readingOrder: [] }),
  extractArchive: async (_archive: string, directory: string) => {
    await phone.unpacking?.()
    phone.files.add(directory)
  },
  getPositions: () => Promise.resolve([{ href: "the beginning" }]),
  openPublication: () => Promise.resolve({}),
}))
vi.mock("@/store/persistence/fonts", () => ({
  listCustomFontUrls: () => Promise.resolve([]),
  parseCustomFont: () => null,
}))
vi.mock("@/store/persistence/files", () => ({
  deleteLocalBookFiles: (bookUuid: string) => {
    for (const file of phone.files) {
      if (file.includes(bookUuid)) phone.files.delete(file)
    }
    return Promise.resolve()
  },
  getLocalBookArchiveUrl: (bookUuid: string, format: string) =>
    `file:///archives/${bookUuid}.${format}`,
  getLocalBookExtractedUrl: (bookUuid: string, format: string) =>
    `file:///extracted/${bookUuid}/${format}/`,
}))
vi.mock("@/store/serverApi", () => ({
  getCoverUrl: () => "https://cover",
  getDownloadUrl: (base: string, bookUuid: string, format: string) =>
    `${base}/${bookUuid}/${format}`,
}))
vi.mock("@/uuid", () => ({ randomUUID: () => crypto.randomUUID() }))

const HOME = "home" as UUID
const uuid = (title: string) => title as UUID
let db: Kysely<DB>
let app: Awaited<ReturnType<typeof openApp>>

/** The app's own store with its download queue, as at a start of the app. */
async function openApp() {
  vi.resetModules()
  const { listenerMiddleware } =
    await import("@/store/listeners/listenerMiddleware")
  const { localApi } = await import("@/store/localApi")
  const { transferFeedbackSlice } =
    await import("@/store/slices/transferFeedbackSlice")
  const { databaseReady } = await import("@/store/actions")
  await import("@/store/listeners/downloadListener")
  const store = configureStore({
    reducer: {
      transferFeedback: transferFeedbackSlice.reducer,
      [localApi.reducerPath]: localApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: false,
        immutableCheck: false,
      }).concat([listenerMiddleware.middleware, localApi.middleware]),
  })
  const { cancelDownload, deleteServer, downloadBook } = localApi.endpoints
  store.dispatch(databaseReady())
  return {
    download: (title: string, format: "audiobook" | "ebook" = "audiobook") =>
      store.dispatch(downloadBook.initiate({ bookUuid: uuid(title), format })),
    logOut: (server: UUID) =>
      store.dispatch(deleteServer.initiate({ uuid: server })),
    /** What a sync does to a book that left its server. */
    syncAway: async (title: string) => {
      await db.deleteFrom("book").where("uuid", "=", uuid(title)).execute()
      store.dispatch(localApi.util.invalidateTags(["Books"]))
    },
    cancel: (title: string) =>
      store.dispatch(
        cancelDownload.initiate({ bookUuid: uuid(title), format: "audiobook" }),
      ),
    failure: () => store.getState().transferFeedback.failure,
  }
}

const addEbook = (title: string) =>
  db
    .insertInto("ebook")
    .values({ uuid: uuid(`${title}-text`), bookUuid: uuid(title) })
    .execute()

const row = (title: string) =>
  db
    .selectFrom("audiobook")
    .select(["downloadStatus", "downloadProgress"])
    .where("bookUuid", "=", uuid(title))
    .executeTakeFirstOrThrow()

const status = async (title: string) => (await row(title)).downloadStatus

/** The transfer of this book, once the app has asked for it `count` times. */
const transferOf = (title: string, count = 1) =>
  vi.waitFor(() => {
    const all = transfers.filter(({ url }) => url.includes(`/${title}/`))
    expect(all).toHaveLength(count)
    return all[count - 1] as Transfer
  })

const settled = (title: string, wanted: string) =>
  vi.waitFor(async () => {
    expect(await status(title)).toBe(wanted)
  })

beforeEach(async () => {
  phone.transfers.length = 0
  phone.files.clear()
  phone.awake.clear()
  phone.unpacking = null
  const { migrations } = await import("@/migrations/migrations")
  db = await openBooksDatabase(migrations as never)
  phone.db = db
  await db
    .insertInto("server")
    .values({ uuid: HOME, baseUrl: "https://home" })
    .execute()
  for (const title of ["One", "Two", "Three"]) {
    await db
      .insertInto("book")
      .values({ uuid: uuid(title), title, serverUuid: HOME })
      .execute()
    await db
      .insertInto("audiobook")
      .values({ uuid: uuid(`${title}-audio`), bookUuid: uuid(title) })
      .execute()
  }
})

describe("the download queue", () => {
  it("downloads a book and keeps the screen on until it is done", async () => {
    app = await openApp()
    await app.download("One")
    const transfer = await transferOf("One")
    expect(phone.awake.size).toBe(1)
    transfer.end(200)
    await settled("One", "DOWNLOADED")
    await vi.waitFor(() => {
      expect(phone.awake.size).toBe(0)
    })
    expect(app.failure()).toBeNull()
  })

  it("starts a download again that the app's end interrupted", async () => {
    await db
      .updateTable("audiobook")
      .set({ downloadStatus: "DOWNLOADING", downloadProgress: 40 })
      .where("bookUuid", "=", uuid("One"))
      .execute()
    app = await openApp()
    ;(await transferOf("One")).end(200)
    await settled("One", "DOWNLOADED")
  })

  it("goes on with the next book when one fails", async () => {
    app = await openApp()
    await app.download("One")
    const first = await transferOf("One")
    await app.download("Two")
    first.fail(new Error("The connection was lost"))
    ;(await transferOf("Two")).end(200)
    await settled("Two", "DOWNLOADED")
    expect(await status("One")).toBe("ERROR")
    expect(app.failure()).toContain("The connection was lost")
    await vi.waitFor(() => {
      expect(phone.awake.size).toBe(0)
    })
  })

  it("goes on with the next book when one is cancelled", async () => {
    app = await openApp()
    await app.download("One")
    const first = await transferOf("One")
    await app.download("Two")
    await app.download("Three")
    await app.cancel("Two")
    expect(first.stopped).toBe(false)
    await app.cancel("One")
    expect(first.stopped).toBe(true)
    await transferOf("Three")
    expect(await status("One")).toBe("NONE")
    expect(await status("Two")).toBe("NONE")
    expect(app.failure()).toBeNull()
  })

  it("takes no error page of the server for a book", async () => {
    app = await openApp()
    await app.download("One")
    ;(await transferOf("One")).end(404)
    await settled("One", "ERROR")
    await vi.waitFor(() => {
      expect(app.failure()).toContain("404")
    })
    expect([...phone.files].filter((file) => file.includes("One"))).toEqual([])
  })

  it("shows no progress for a book of unknown size", async () => {
    app = await openApp()
    await app.download("One")
    const transfer = await transferOf("One")
    transfer.progress({ totalBytesWritten: 10, totalBytesExpectedToWrite: -1 })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect((await row("One")).downloadProgress).toBe(0)
    transfer.progress({ totalBytesWritten: 10, totalBytesExpectedToWrite: 40 })
    await vi.waitFor(async () => {
      expect((await row("One")).downloadProgress).toBe(25)
    })
  })

  it("leaves nothing of a book that is cancelled while it is unpacked", async () => {
    app = await openApp()
    await app.download("One")
    phone.unpacking = async () => {
      await app.cancel("One")
    }
    ;(await transferOf("One")).end(200)
    await vi.waitFor(() => {
      expect(phone.awake.size).toBe(0)
    })
    expect(await status("One")).toBe("NONE")
    expect([...phone.files].filter((file) => file.includes("One"))).toEqual([])
  })

  it("does nothing on a second tap", async () => {
    app = await openApp()
    await app.download("One")
    await transferOf("One")
    await app.download("One")
    expect(await status("One")).toBe("DOWNLOADING")
    await app.download("Two")
    await app.download("Three")
    await app.download("Two")
    ;(await transferOf("One")).end(200)
    await transferOf("Two")
  })

  it("goes on with another server's book when the server of one is removed", async () => {
    await db
      .insertInto("server")
      .values({ uuid: uuid("other"), baseUrl: "https://other" })
      .execute()
    await db
      .updateTable("book")
      .set({ serverUuid: uuid("other") })
      .where("uuid", "=", uuid("Two"))
      .execute()
    app = await openApp()
    await app.download("One")
    const transfer = await transferOf("One")
    await app.download("Two")
    // A server that no longer answers: this transfer would never tell how far it is.
    await app.logOut(HOME)
    ;(await transferOf("Two")).end(200)
    await settled("Two", "DOWNLOADED")
    expect(transfer.stopped).toBe(true)
    expect(app.failure()).toBeNull()
  })

  it("leaves the running download alone when another server is removed", async () => {
    await db
      .insertInto("server")
      .values({ uuid: uuid("other"), baseUrl: "https://other" })
      .execute()
    app = await openApp()
    await app.download("One")
    const transfer = await transferOf("One")
    await app.logOut(uuid("other"))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(transfer.stopped).toBe(false)
    transfer.end(200)
    await settled("One", "DOWNLOADED")
  })

  it("goes on with the next book when a sync takes one away", async () => {
    app = await openApp()
    await app.download("One")
    const transfer = await transferOf("One")
    await app.download("Two")
    await app.syncAway("One")
    await transferOf("Two")
    expect(transfer.stopped).toBe(true)
  })

  it("says nothing about a book that a sync took away while it was unpacked", async () => {
    await addEbook("One")
    phone.unpacking = async () => {
      await db.deleteFrom("book").where("uuid", "=", uuid("One")).execute()
    }
    app = await openApp()
    await app.download("One", "ebook")
    ;(await transferOf("One")).end(200)
    await vi.waitFor(() => {
      expect(phone.awake.size).toBe(0)
    })
    expect(app.failure()).toBeNull()
    expect([...phone.files].filter((file) => file.includes("One"))).toEqual([])
  })

  it("starts a book at its beginning, but never over a place on another device", async () => {
    await addEbook("One")
    app = await openApp()
    await app.download("One", "ebook")
    ;(await transferOf("One")).end(200)
    await vi.waitFor(() => {
      expect(phone.awake.size).toBe(0)
    })
    const place = await db
      .selectFrom("position")
      .select(["locator", "timestamp"])
      .where("bookUuid", "=", uuid("One"))
      .executeTakeFirstOrThrow()
    // The server keeps the later of two places, and this one was never read to.
    expect(place).toEqual({ locator: { href: "the beginning" }, timestamp: 0 })
  })

  it("keeps the place that a book got while it was unpacked", async () => {
    await addEbook("One")
    const place = JSON.stringify({ href: "chapter 3" })
    phone.unpacking = async () => {
      await db
        .insertInto("position")
        .values({
          uuid: uuid("place"),
          bookUuid: uuid("One"),
          locator: place as never,
          timestamp: 5,
        })
        .execute()
    }
    app = await openApp()
    await app.download("One", "ebook")
    ;(await transferOf("One")).end(200)
    await vi.waitFor(() => {
      expect(phone.awake.size).toBe(0)
    })
    expect(app.failure()).toBeNull()
    const book = await db
      .selectFrom("ebook")
      .innerJoin("position", "position.bookUuid", "ebook.bookUuid")
      .select(["ebook.downloadStatus", "position.locator"])
      .where("ebook.bookUuid", "=", uuid("One"))
      .executeTakeFirstOrThrow()
    expect(book).toEqual({
      downloadStatus: "DOWNLOADED",
      locator: { href: "chapter 3" },
    })
  })

  it("stops the transfer of a book that is gone", async () => {
    app = await openApp()
    await app.download("One")
    const transfer = await transferOf("One")
    await db.deleteFrom("book").where("uuid", "=", uuid("One")).execute()
    transfer.progress({ totalBytesWritten: 10, totalBytesExpectedToWrite: 40 })
    await vi.waitFor(() => {
      expect(transfer.stopped).toBe(true)
    })
    expect(app.failure()).toBeNull()
  })
})
