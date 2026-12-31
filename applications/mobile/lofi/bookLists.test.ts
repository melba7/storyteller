// LOFI-FORK: tests for the lists of books: the servers', and the one behind the shelves (see
// FORK.md).
import { type Kysely } from "kysely"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { type DB } from "@/database/schema"
import { type UUID } from "@/uuid"

import {
  type BookThere,
  HOME,
  bookServer,
  kept,
  listBooks,
  openPhone,
  openStore,
} from "./testing/bookPhone"

const REDWOOD = "redwood" as UUID
let db: Kysely<DB>
let store: Awaited<ReturnType<typeof openStore>>
let server: ReturnType<typeof bookServer>
let books: BookThere[]

const book = (uuid: string): BookThere => ({
  uuid: uuid as UUID,
  title: uuid,
  status: { name: "To read" },
  position: null,
})
const later = (seconds: number) => {
  vi.setSystemTime(Date.now() + seconds * 1000)
}
const settled = () => new Promise((resolve) => setTimeout(resolve, 5))
async function onShelves() {
  const { localApi } = await import("@/store/localApi")
  return store
    .dispatch(
      localApi.endpoints.listBooks.initiate(undefined, { forceRefetch: true }),
    )
    .unwrap()
}

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-31T08:00:00Z") })
  kept.clear()
  books = [book(REDWOOD), book("salt")]
  server = bookServer(books)
  db = await openPhone()
  store = await openStore()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("the server's list", () => {
  it("is asked for again when it is an hour old, or when there was no answer", async () => {
    const { askForNewBooks } = await import("./freshBooks")
    const ask = async () => {
      server.asked.length = 0
      askForNewBooks([{ uuid: HOME }], store.dispatch)
      await settled()
      return server.asked
    }
    await listBooks(store)
    later(59 * 60)
    expect(await ask()).toEqual([])
    later(2 * 60)
    server.there.silent = true
    expect(await ask()).toEqual(["GET list"])
    server.there.silent = false
    expect(await ask()).toEqual(["GET list"])
    expect(await ask()).toEqual([])
  })

  it("is not read with every look at the servers", async () => {
    await listBooks(store)
    const { getLastListBooksResponse, getServers } =
      await import("@/database/servers")
    expect(await getServers()).toEqual([
      expect.not.objectContaining({ lastListBooksResponse: expect.anything() }),
    ])
    expect(await getLastListBooksResponse(HOME)).toHaveLength(2)
  })

  it("does not bring back a book that was deleted while it was on its way", async () => {
    await listBooks(store)
    const { bookWasDeleted } = await import("./deletedBooks")
    bookWasDeleted(REDWOOD)
    await db.deleteFrom("book").where("uuid", "=", REDWOOD).execute()
    await listBooks(store)
    expect((await onShelves()).map(({ uuid }) => uuid)).toEqual(["salt"])
  })
})

describe("a download", () => {
  it("shows how far it is on the shelves, now and then", async () => {
    await listBooks(store)
    await onShelves()
    const { localApi } = await import("@/store/localApi")
    const { showDownload } = await import("./shelfDownloads")
    const ring = () => {
      const list = localApi.endpoints.listBooks.select()(store.getState())
      const { audiobook } = list.data!.find(({ uuid }) => uuid === REDWOOD)!
      return `${audiobook?.downloadStatus} ${audiobook?.downloadProgress}`
    }
    const at = (downloadProgress: number) => {
      showDownload(store.dispatch, REDWOOD, "audiobook", {
        downloadStatus: "DOWNLOADING",
        downloadProgress,
      })
      return ring()
    }
    expect(at(1)).toBe("DOWNLOADING 1")
    later(1)
    expect(at(8)).toBe("DOWNLOADING 1")
    later(1)
    expect(at(16)).toBe("DOWNLOADING 16")
    showDownload(store.dispatch, REDWOOD, "audiobook", {
      downloadStatus: "DOWNLOADED",
      downloadProgress: 100,
    })
    expect(ring()).toBe("DOWNLOADED 100")
  })

  it("puts a book that was removed from the phone back on the shelves", async () => {
    await listBooks(store)
    const { hideBook } = await import("@/apple-look/bookcase/bookcase")
    const { changeBookcase } =
      await import("@/apple-look/bookcase/bookcaseStore")
    const hidden = () =>
      (JSON.parse(kept.get("books.bookcase")!) as { hidden: string[] }).hidden
    changeBookcase((now) => hideBook(hideBook(now, REDWOOD), "salt"))
    await settled()
    expect(hidden()).toEqual([REDWOOD, "salt"])
    const { localApi } = await import("@/store/localApi")
    await store.dispatch(
      localApi.endpoints.downloadBook.initiate({
        bookUuid: REDWOOD,
        format: "audiobook",
      }),
    )
    await settled()
    expect(hidden()).toEqual(["salt"])
  })
})
