// LOFI-FORK: tests for how a read-along book's sentences reach iOS (see FORK.md), with the app's own
// database and the listener that opens a book.
import { type Kysely } from "kysely"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type DB } from "@/database/schema"
import { type UUID } from "@/uuid"

import { openPhone, openStore } from "./testing/bookPhone"

const SEA = "sea" as UUID
const XHTML = "application/xhtml+xml"
const clip = (sentence: number) => ({
  relativeUrl: "audio/1.mp3",
  textResource: "text/1.xhtml",
  fragmentId: `s${sentence}`,
  start: sentence * 10,
  end: sentence * 10 + 10,
  duration: 10,
})

const native = {
  lofiOpenPublication: vi.fn(() => Promise.resolve()),
  openPublication: vi.fn((..._told: unknown[]) => Promise.resolve({})),
  getOverlayClips: vi.fn(() => Promise.resolve([clip(0), clip(1)])),
  seekTo: vi.fn((..._where: unknown[]) => Promise.resolve()),
  getClip: vi.fn((): Promise<unknown> => Promise.resolve(clip(1))),
}
vi.doMock("@/modules/readium/src/ReadiumModule", () => ({ default: native }))
vi.doMock("@/modules/readium", () => ({
  Storyteller: {
    ...native,
    getCurrentTrack: () => Promise.resolve(null),
    loadTracks: () => Promise.resolve(),
    pause: () => Promise.resolve(),
    setRate: () => Promise.resolve(),
    unload: () => Promise.resolve(),
  },
  openPublication: native.openPublication,
  getClip: native.getClip,
  getResource: () => Promise.resolve(null),
}))
vi.doMock("expo-router", () => ({ router: {} }))
vi.doMock("@/store/tracks", () => ({
  generateTracks: () => Promise.resolve([{ relativeUri: "audio/1.mp3" }]),
}))

let db: Kysely<DB>
let store: Awaited<ReturnType<typeof openStore>>

/** A book that was read to its second sentence, with the sentences the phone has stored. */
async function sea(clips: string | null) {
  await db
    .insertInto("book")
    .values({ uuid: SEA, title: "Sea" } as never)
    .execute()
  const locator = {
    href: "text/1.xhtml",
    type: XHTML,
    locations: { fragments: ["s1"] },
  }
  await db
    .insertInto("readaloud")
    .values({
      uuid: "sea-aloud",
      bookUuid: SEA,
      status: "ALIGNED",
      downloadStatus: "DOWNLOADED",
      clips,
      positions: JSON.stringify([locator]),
    } as never)
    .execute()
  await db
    .insertInto("position")
    .values({
      uuid: "here",
      bookUuid: SEA,
      locator: JSON.stringify(locator),
      timestamp: 1,
    } as never)
    .execute()
}
async function open() {
  const { bookshelfSlice } = await import("@/store/slices/bookshelfSlice")
  store.dispatch(
    bookshelfSlice.actions.bookOpened({ bookUuid: SEA, format: "readaloud" }),
  )
  await vi.waitFor(() => {
    expect(native.seekTo).toHaveBeenCalled()
  })
}

beforeEach(async () => {
  vi.resetModules()
  vi.clearAllMocks()
  db = await openPhone()
  store = await openStore()
  await import("@/store/listeners/bookOpenListener")
})

describe("a read-along book", () => {
  it("opens with its sentences as they are stored, and reads none of them", async () => {
    const stored = JSON.stringify([clip(0), clip(1)])
    await sea(stored)
    await open()
    const [[uuid, uri, sentences]] = native.lofiOpenPublication.mock
      .calls as never as [string[]]
    expect([uuid, sentences]).toEqual([SEA, stored])
    expect(uri).toMatch(/^file:/)
    // iOS has the book open by now, and answers this at once.
    expect(native.openPublication).toHaveBeenCalledWith(SEA, uri, undefined)
    expect(native.getOverlayClips).not.toHaveBeenCalled()
    expect(native.seekTo).toHaveBeenCalledWith("audio/1.mp3", 10, true)
  })

  it("still finds the sentence of a place that iOS knows none for", async () => {
    await sea(JSON.stringify([clip(0), clip(1)]))
    native.getClip.mockResolvedValueOnce(null)
    await open()
    expect(native.seekTo).toHaveBeenCalledWith("audio/1.mp3", 0, true)
  })

  it.each([null, "[]"])(
    "lets iOS find the sentences when the phone has stored %s",
    async (stored) => {
      await sea(stored)
      await open()
      expect(native.lofiOpenPublication).not.toHaveBeenCalled()
      const { getOverlayClipsForBook } = await import("@/database/books")
      expect(await getOverlayClipsForBook(SEA)).toEqual([clip(0), clip(1)])
    },
  )
})
