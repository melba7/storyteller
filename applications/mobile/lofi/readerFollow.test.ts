// LOFI-FORK: tests for the sounds that follow the pages of a book read on screen, which make way
// for a podcast (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type UUID } from "@/uuid"

const phone = vi.hoisted(() => ({
  readerReached: vi.fn((..._where: unknown[]) => Promise.resolve()),
  readerStopped: vi.fn(() => Promise.resolve()),
  leave: (_state: string) => {},
  bookPlays: false,
  podcastPlays: false,
  listeners: new Set<() => void>(),
}))
vi.mock("react-native", () => ({
  AppState: {
    addEventListener: (_event: string, listener: (state: string) => void) => {
      phone.leave = listener
    },
  },
}))
// Other listeners that come with the file.
vi.mock("@/apple-look/bookcase/hiddenBooks", () => ({}))
vi.mock("./continueBook", () => ({}))
vi.mock("./refusedServers", () => ({}))
vi.mock("./shelfPlaces", () => ({}))
vi.mock("./sleepShake", () => ({}))
vi.mock("./statusFollowsPlace", () => ({}))
vi.mock("@/logger", () => ({ logger: { error() {} } }))
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@/modules/lofi-score", () => ({
  LofiScore: {
    readerReached: phone.readerReached,
    readerStopped: phone.readerStopped,
  },
}))
vi.mock("@/modules/readium", () => ({
  getClip: () => Promise.resolve({ relativeUrl: "audio/1.mp3", start: 12 }),
}))
vi.mock("@/modules/podcasts/playerInstance", () => ({
  player: {
    getView: () => ({ isPlaying: phone.podcastPlays }),
    subscribe: (listener: () => void) => {
      phone.listeners.add(listener)
      return () => phone.listeners.delete(listener)
    },
  },
}))
vi.mock("@/store/localApi", () => {
  const answer = (value: unknown) => ({
    initiate: () => () => ({ unwrap: () => Promise.resolve(value) }),
  })
  return {
    localApi: {
      endpoints: {
        getBook: answer({ uuid: "a-1" }),
        getBookPositions: answer([]),
      },
    },
  }
})
vi.mock("@/store/selectors/bookshelfSelectors", () => ({
  getCurrentlyPlayingBookUuid: () => "a-1",
  getCurrentlyPlayingFormat: () => "readaloud",
  getIsPlaying: () => phone.bookPlays,
}))

const { listenerMiddleware } =
  await import("@/store/listeners/listenerMiddleware")
const { bookLocatorChanged } = await import("@/store/actions")
await import("./readerFollow")

const store = configureStore({
  reducer: () => ({}),
  middleware: (getDefault) =>
    getDefault().prepend(listenerMiddleware.middleware),
})

const rest = (ms: number) => new Promise((done) => setTimeout(done, ms))

async function turnThePage() {
  store.dispatch(
    bookLocatorChanged({
      bookUuid: "a-1" as UUID,
      locator: { href: "text/1.xhtml", type: "application/xhtml+xml" },
      timestamp: Date.now(),
    }),
  )
  await rest(400)
}

function podcast(plays: boolean) {
  phone.podcastPlays = plays
  for (const listener of phone.listeners) listener()
}

describe("the sounds that follow the pages", () => {
  beforeEach(() => {
    phone.bookPlays = false
    podcast(false)
    phone.readerReached.mockClear()
    phone.readerStopped.mockClear()
  })

  it("go along with the page while nothing else plays", async () => {
    await turnThePage()
    expect(phone.readerReached.mock.calls).toEqual([["a-1", "audio/1.mp3", 12]])
  })

  it("stay out of a podcast that plays while a book is read", async () => {
    podcast(true)
    await turnThePage()
    expect(phone.readerReached).not.toHaveBeenCalled()

    podcast(false)
    await turnThePage()
    expect(phone.readerReached).toHaveBeenCalledTimes(1)
  })

  it("end when a podcast starts, once, and not again with every second of it", async () => {
    await turnThePage()
    phone.readerStopped.mockClear()
    podcast(true)
    podcast(true)
    podcast(true)
    expect(phone.readerStopped).toHaveBeenCalledTimes(1)
  })

  it("end when the app leaves the screen", async () => {
    await turnThePage()
    phone.readerStopped.mockClear()
    phone.leave("background")
    expect(phone.readerStopped).toHaveBeenCalledTimes(1)
  })
})
