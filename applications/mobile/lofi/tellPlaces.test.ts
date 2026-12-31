// LOFI-FORK: tests for the places that the servers are told of (see FORK.md), with the app's own
// database and a server that has web's rules.
import { type Kysely, sql } from "kysely"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { type DB } from "@/database/schema"
import { type UUID } from "@/uuid"

import {
  type BookThere,
  HOME,
  type Place,
  app,
  at,
  bookServer,
  listBooks,
  openPhone,
  openStore,
} from "./testing/bookPhone"

let db: Kysely<DB>
let store: Awaited<ReturnType<typeof openStore>>
let server: ReturnType<typeof bookServer>
let books: BookThere[]

const REDWOOD = "redwood" as UUID
const book = (
  uuid: string,
  status: string | null,
  position: Place | null = null,
): BookThere => ({
  uuid: uuid as UUID,
  title: uuid,
  status: status === null ? null : { name: status },
  position,
})

/** Sends what is due, as every three seconds, `seconds` after the last time. */
async function round(seconds = 3) {
  vi.setSystemTime(Date.now() + seconds * 1000)
  server.asked.length = 0
  const { syncPositions } =
    await import("@/store/listeners/positionSyncListener")
  await syncPositions(store.dispatch)
  // A newer place from the server is written down by a listener.
  await new Promise((resolve) => setTimeout(resolve, 5))
  return server.asked
}
const list = () => listBooks(store)
/** The end of a download: the files are here, and a first place if there is none yet. */
async function download(...uuids: string[]) {
  for (const uuid of uuids as UUID[]) {
    await db
      .updateTable("audiobook")
      .set({ downloadStatus: "DOWNLOADED" })
      .where("bookUuid", "=", uuid)
      .execute()
    await db
      .insertInto("position")
      .values({
        uuid: `first-${uuid}` as UUID,
        bookUuid: uuid,
        locator: JSON.stringify(at(0)) as never,
        timestamp: 0,
      })
      .onConflict((oc) => oc.column("bookUuid").doNothing())
      .execute()
  }
}
async function read(uuid: UUID, part: number, timestamp = Date.now()) {
  const { localApi } = await import("@/store/localApi")
  await store.dispatch(
    localApi.endpoints.updatePosition.initiate({
      bookUuid: uuid,
      locator: at(part) as never,
      timestamp,
    }),
  )
  await new Promise((resolve) => setTimeout(resolve, 5))
}
async function onPhone(uuid = REDWOOD) {
  const { getBook } = await import("@/database/books")
  const now = await getBook(uuid)
  const part = now?.position?.locator.locations?.totalProgression
  return `${now?.status?.name} ${part}`
}

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-31T08:00:00Z") })
  books = [book(REDWOOD, "To read")]
  server = bookServer(books)
  db = await openPhone()
  store = await openStore()
  await list()
})
afterEach(() => {
  app.currentState = "background"
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("a book that was only downloaded", () => {
  it("stays under To Read, here and on the server", async () => {
    await download(REDWOOD)
    // The server's rule makes any first place "Reading", so it isn't told of one that nobody read.
    expect(await round()).toEqual(["GET redwood"])
    await list()
    expect(await onPhone()).toBe("To read 0")
    expect(books[0]?.status?.name).toBe("To read")
  })

  it("still gets the place that another device reads to", async () => {
    await download(REDWOOD)
    await round()
    books[0]!.position = { locator: at(0.4), timestamp: Date.now() }
    await round(60)
    expect(await onPhone()).toBe("Reading 0.4")
  })
})

describe("the places that are sent", () => {
  beforeEach(async () => {
    for (const uuid of ["a", "b", "c"]) books.push(book(uuid, "To read"))
    await list()
    await download(REDWOOD, "a", "b", "c")
    await read(REDWOOD, 0.1)
    await read("a" as UUID, 0.1, Date.now() + 1)
    await read("b" as UUID, 0.1, Date.now() + 2)
  })

  it("are the ones that changed, the last one first", async () => {
    expect(await round()).toEqual(["POST b", "POST a", "POST redwood", "GET c"])
    expect(await round()).toEqual([])
    await read(REDWOOD, 0.2)
    expect(await round()).toEqual(["POST redwood"])
    expect(await round()).toEqual([])
  })

  it("are all of them once a minute, which brings what other devices read", async () => {
    await round()
    books[1]!.position = { locator: at(0.7), timestamp: Date.now() + 10_000 }
    expect(await round(60)).toHaveLength(5)
    expect(await onPhone("a" as UUID)).toBe("Reading 0.7")
    expect(await round()).toEqual([])
  })

  it("go on being sent after the database could not be read once", async () => {
    await import("@/store/listeners/positionSyncListener")
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] })
    app.currentState = "active"
    server.asked.length = 0
    await sql`alter table position rename to away`.execute(db)
    store.dispatch({ type: "the loop begins with the first action" })
    await vi.advanceTimersByTimeAsync(1000)
    await sql`alter table away rename to position`.execute(db)
    expect(server.asked).toEqual([])
    await vi.advanceTimersByTimeAsync(3000)
    expect(server.asked[0]).toBe("POST b")
  })

  it("are all of them when the app comes to the front again", async () => {
    await round()
    expect(await round(20)).toHaveLength(4)
  })

  it("are all of them as soon as a server answers again, not a minute later", async () => {
    await round()
    vi.setSystemTime(Date.now() + 3_600_000)
    books[0]!.position = { locator: at(0.7), timestamp: Date.now() - 1000 }
    server.there.silent = true
    // One question a round is enough to hear that nobody answers.
    expect(await round()).toHaveLength(1)
    expect(await round()).toHaveLength(1)
    server.there.silent = false
    await round()
    expect(await onPhone()).toBe("Reading 0.7")
    // And then only what changed, as before.
    expect(await round()).toEqual([])
  })

  it("wait when the server gives no answer to the first one", async () => {
    server.there.silent = true
    expect(await round()).toEqual(["POST b"])
    expect(await round()).toEqual(["POST b"])
    server.there.silent = false
    expect(await round()).toEqual(["POST b", "POST a", "POST redwood", "GET c"])
  })

  it("of a server that gives no answer let the others go first", async () => {
    const { notAnswered, placesToTell } = await import("./tellPlaces")
    const { getDownloadedPositions } = await import("@/database/positions")
    const serverUuid = "other" as UUID
    const here = (await getDownloadedPositions()).map((place) =>
      place.bookUuid === ("a" as UUID) ? { ...place, serverUuid } : place,
    )
    const due = async () =>
      (await placesToTell(here)).map(({ bookUuid }) => bookUuid)
    expect(await due()).toEqual(["b", "a", REDWOOD, "c"])
    notAnswered(HOME, { status: "FETCH_ERROR" })
    expect(await due()).toEqual(["a", "b", REDWOOD, "c"])
  })
})

describe("a book that was finished without signal", () => {
  beforeEach(async () => {
    await download(REDWOOD)
    await read(REDWOOD, 0.9)
    await round()
    server.there.silent = true
    await read(REDWOOD, 1, Date.now() + 1000)
    await round()
    expect(await onPhone()).toBe("Read 1")
  })

  it("is told of although its files were removed since", async () => {
    await db.updateTable("audiobook").set({ downloadStatus: "NONE" }).execute()
    server.there.silent = false
    expect(await round()).toEqual(["POST redwood"])
    expect(await round()).toEqual([])
    await list()
    expect(await onPhone()).toBe("Read 1")
    expect(books[0]?.status?.name).toBe("Read")
  })

  it("stays Read when the server's list was made before it heard of that", async () => {
    server.there.silent = false
    await list()
    expect(await onPhone()).toBe("Read 1")
    await round()
    await list()
    expect(await onPhone()).toBe("Read 1")
  })
})

describe("a book that was read without signal and never told of", () => {
  const DAY = 24 * 60 * 60 * 1000
  const readBefore = (days: number) =>
    db
      .updateTable("position")
      .set({ timestamp: Date.now() - days * DAY })
      .where("bookUuid", "=", REDWOOD)
      .execute()
  /** Its files are gone since, and it is marked as read on the server's own page. */
  async function finishedElsewhere(days: number) {
    await download(REDWOOD)
    await read(REDWOOD, 0.9)
    await readBefore(days)
    await db.updateTable("audiobook").set({ downloadStatus: "NONE" }).execute()
    await round()
    books[0]!.status = { name: "Read" }
    await list()
    await round(61)
    await list()
  }

  it("takes its status from the server once the place was told", async () => {
    await finishedElsewhere(10)
    expect(await onPhone()).toBe("Read 0.9")
  })

  it("takes it as well when the place is too old to be told", async () => {
    await finishedElsewhere(40)
    expect(await onPhone()).toBe("Read 0.9")
  })
})

describe("a book that has no status on the server", () => {
  it("is not put back under To Read by every list", async () => {
    books.push(book("quiet", null))
    await list()
    await download("quiet")
    expect(await onPhone("quiet" as UUID)).toBe("To read 0")
    await read("quiet" as UUID, 0.3)
    await round()
    await list()
    expect(await onPhone("quiet" as UUID)).toBe("Reading 0.3")
  })
})

describe("a book that opens before it was asked for", () => {
  const open = async () => {
    const { furtherPlace, movedTo } = await import("./tellPlaces")
    const { getBook } = await import("@/database/books")
    const here = (await getBook(REDWOOD))!
    const further = await furtherPlace(here, store.dispatch)
    const now = await movedTo(here, further, store.dispatch)
    return now.position?.locator.locations?.totalProgression
  }
  beforeEach(async () => {
    await download(REDWOOD)
    await read(REDWOOD, 0.4)
    server.asked.length = 0
  })

  it("goes on where another device stopped, which is not overwritten", async () => {
    books[0]!.position = { locator: at(0.7), timestamp: Date.now() + 5000 }
    expect(await open()).toBe(0.7)
    expect(await onPhone()).toBe("Reading 0.7")
    await read(REDWOOD, 0.71, Date.now() + 6000)
    await round()
    expect(books[0]?.position?.locator).toEqual(at(0.71))
  })

  it("stays at its own place when that is the last one", async () => {
    books[0]!.position = { locator: at(0.7), timestamp: Date.now() - 5000 }
    expect(await open()).toBe(0.4)
  })

  it("asks nothing when the server just had its place", async () => {
    await round()
    server.asked.length = 0
    expect(await open()).toBe(0.4)
    expect(server.asked).toEqual([])
  })

  it("does not wait when there is no signal", async () => {
    server.there.silent = true
    await round()
    const before = performance.now()
    expect(await open()).toBe(0.4)
    expect(performance.now() - before).toBeLessThan(500)
  })

  it("asks when the last round got no answer, whenever that round was", async () => {
    await round()
    // The other device reads on for an hour while this phone sleeps. It wakes without signal.
    vi.setSystemTime(Date.now() + 3_600_000)
    books[0]!.position = { locator: at(0.7), timestamp: Date.now() - 1000 }
    server.there.silent = true
    await round()
    server.there.silent = false
    expect(await open()).toBe(0.7)
    await read(REDWOOD, 0.71, Date.now() + 500)
    await round()
    expect(books[0]?.position?.locator).toEqual(at(0.71))
  })

  it("does not wait for a slow server", async () => {
    server.there.slow = 3000
    const before = performance.now()
    expect(await open()).toBe(0.4)
    expect(performance.now() - before).toBeLessThan(1500)
  })
})

describe("a status set by hand", () => {
  it("is not read again and again for a book that has no server", async () => {
    const { getDirtyStatuses } = await import("@/database/statuses")
    await db
      .updateTable("bookToStatus")
      .set({ dirty: "true" })
      .where("bookUuid", "=", REDWOOD)
      .execute()
    expect(await getDirtyStatuses()).toMatchObject([
      { bookUuid: REDWOOD, serverUuid: HOME },
    ])
    await db.updateTable("book").set({ serverUuid: null }).execute()
    expect(await getDirtyStatuses()).toEqual([])
  })
})
