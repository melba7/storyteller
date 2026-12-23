// LOFI-FORK: tests for the voice of a read-aloud book, which goes along to a place that the
// listener picks (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  type ReadiumLocation,
  type ReadiumLocator,
} from "@/modules/readium/src/Readium.types"
import { type UUID } from "@/uuid"

const XHTML = "application/xhtml+xml"
const phone = vi.hoisted(() => {
  const clip = (page: number, sentence: number) => ({
    relativeUrl: `audio/${page}.mp3`,
    textResource: `text/${page}.xhtml`,
    fragmentId: `s${page}-${sentence}`,
    start: sentence * 10,
  })
  return {
    seekTo: vi.fn((..._where: unknown[]) => Promise.resolve()),
    getClips: vi.fn(),
    clips: [clip(1, 0), clip(1, 1), clip(2, 0), clip(2, 1)],
    playing: false,
    book: "a-1",
  }
})

vi.mock("@/modules/readium", () => ({
  Storyteller: { seekTo: phone.seekTo },
  // As the phone does it: a place without a sentence has no spot in the audio.
  getClip: (_book: object, _format: string, { locations }: ReadiumLocator) =>
    Promise.resolve(
      phone.clips.find((each) => each.fragmentId === locations?.fragments?.[0]),
    ),
  getResource: () =>
    Promise.resolve(
      `<body><p id="s2-0">The boat was late.</p><p id="s2-1">Ada waited.</p></body>`,
    ),
}))
vi.mock("@/database/books", () => ({
  getOverlayClipsForBook: phone.getClips,
}))
vi.mock("@/logger", () => ({ logger: { error() {} } }))
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@/store/localApi", () => {
  const answer = (value: unknown) => ({
    initiate: () => () => ({ unwrap: () => Promise.resolve(value) }),
  })
  const readingOrder = [{ href: "text/1.xhtml" }, { href: "text/2.xhtml" }]
  return {
    localApi: {
      endpoints: {
        updatePosition: answer(null),
        getBook: answer({
          uuid: "a-1",
          readaloud: { epubManifest: { readingOrder } },
        }),
        getBookPositions: answer([]),
      },
    },
  }
})
vi.mock("@/store/selectors/bookshelfSelectors", () => ({
  getCurrentlyPlayingBookUuid: () => phone.book,
  getCurrentlyPlayingFormat: () => "readaloud",
  getIsPlaying: () => phone.playing,
}))
vi.mock("@/store/slices/bookshelfSlice", () => ({
  bookshelfSlice: { actions: { isPlayingChanged: { type: "playing" } } },
}))

const { listenerMiddleware } =
  await import("@/store/listeners/listenerMiddleware")
await import("@/store/listeners/syncListeners")
const {
  bookLocatorChanged,
  bookmarkPressed,
  miniPlayerSliderChapterPositionChanged,
  navItemPressed,
  serverPositionUpdated,
} = await import("@/store/actions")

const store = configureStore({
  reducer: () => ({}),
  middleware: (getDefault) =>
    getDefault().prepend(listenerMiddleware.middleware),
})
const to = (locations: ReadiumLocation) => ({
  bookUuid: "a-1" as UUID,
  locator: { href: "text/2.xhtml", type: XHTML, locations },
  timestamp: 1,
})

const rest = (ms: number) => new Promise((done) => setTimeout(done, ms))

describe("the voice", () => {
  beforeEach(() => {
    phone.seekTo.mockClear()
    phone.getClips.mockReset()
    phone.getClips.mockResolvedValue(phone.clips)
    phone.playing = false
    phone.book = "a-1"
  })

  it("goes to the first sentence of a chapter that is picked from the contents", async () => {
    store.dispatch(navItemPressed(to({ progression: 0 })))
    await vi.waitFor(() => {
      expect(phone.seekTo).toHaveBeenCalledWith("audio/2.mp3", 0, true)
    })
  })

  it("tells its sentence when it plays, or the end of the old one leads the page back", async () => {
    phone.playing = true
    store.dispatch(navItemPressed(to({ progression: 0 })))
    await vi.waitFor(() => {
      expect(phone.seekTo).toHaveBeenCalledWith("audio/2.mp3", 0, undefined)
    })
  })

  it("goes once to where the slider rests, and not to all the places that it passes", async () => {
    phone.playing = true
    for (let at = 0; at < 30; at += 1) {
      store.dispatch(
        miniPlayerSliderChapterPositionChanged(to({ progression: at / 40 })),
      )
      await rest(8)
    }
    expect(phone.seekTo).not.toHaveBeenCalled()
    await rest(300)
    expect(phone.seekTo.mock.calls).toEqual([["audio/2.mp3", 10, undefined]])
    expect(phone.getClips).toHaveBeenCalledTimes(1)
  })

  // The page tells its first sentence later, and only when a whole one is on it.
  it("goes along quietly with the slider of a paused book", async () => {
    store.dispatch(
      miniPlayerSliderChapterPositionChanged(to({ progression: 0.7 })),
    )
    await rest(300)
    expect(phone.seekTo.mock.calls).toEqual([["audio/2.mp3", 10, true]])
  })

  it("is not held up by the place of another book", async () => {
    phone.getClips.mockImplementation(async () => {
      await rest(40)
      return phone.clips
    })
    store.dispatch(serverPositionUpdated(to({ progression: 0 })))
    await rest(10)
    store.dispatch(
      serverPositionUpdated({
        ...to({ progression: 0 }),
        bookUuid: "b-2" as UUID,
      }),
    )
    await rest(100)
    expect(phone.seekTo.mock.calls).toEqual([["audio/2.mp3", 0, true]])
  })

  it("goes only to the last of two places, and never into another book", async () => {
    phone.playing = true
    store.dispatch(
      miniPlayerSliderChapterPositionChanged(to({ progression: 0.7 })),
    )
    store.dispatch(bookmarkPressed(to({ fragments: ["s2-0"] })))
    await rest(300)
    expect(phone.seekTo.mock.calls).toEqual([["audio/2.mp3", 0, true]])

    phone.seekTo.mockClear()
    phone.getClips.mockImplementation(() => {
      phone.book = "b-2"
      return Promise.resolve(phone.clips)
    })
    store.dispatch(navItemPressed(to({ progression: 0 })))
    await rest(30)
    expect(phone.getClips).toHaveBeenCalledTimes(1)
    expect(phone.seekTo).not.toHaveBeenCalled()
  })

  it("stays where it is when the reader turns to a page without a sentence", async () => {
    store.dispatch(bookLocatorChanged(to({ progression: 0.7 })))
    await rest(30)
    expect(phone.seekTo).not.toHaveBeenCalled()
  })
})
