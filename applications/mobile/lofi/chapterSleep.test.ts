// LOFI-FORK: tests for a book's sleep timer that stops at the end of the chapter (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/** The player in Swift: a place that runs with the clock, and a time at which it stops. */
const player = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return {
    playing: true,
    rate: 1,
    file: 0,
    /** The second in the file, at the time `since`. */
    from: 0,
    since: 0,
    deadline: null as number | null,
    stopTimer: undefined as ReturnType<typeof setTimeout> | undefined,
    stopped: (_deadline: number) => {},
    paused: 0,
    position() {
      const ran = this.playing ? (Date.now() - this.since) / 1000 : 0
      return this.from + ran * this.rate
    },
    /** Puts the player somewhere, as a tap or the lock screen does. */
    put(file: number, second: number) {
      Object.assign(this, { file, from: second, since: Date.now() })
    },
    halt() {
      this.put(this.file, this.position())
      this.playing = false
    },
  }
})
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@/logger", () => ({
  logger: {
    debug() {},
    error(problem: unknown) {
      throw problem instanceof Error ? problem : new Error(String(problem))
    },
  },
}))
vi.mock("@/modules/readium", () => ({
  AUDIOBOOK_TOC_LOOKAHEAD_SECONDS: 3,
  Storyteller: {
    getCurrentTrackIndex: () => Promise.resolve(player.file),
    getPosition: () => Promise.resolve(player.position()),
    pause: () => {
      player.paused += 1
      player.halt()
      return Promise.resolve()
    },
    setSleepTimer: (deadline: number | null) => {
      clearTimeout(player.stopTimer)
      player.deadline = deadline
      if (deadline !== null) {
        player.stopTimer = setTimeout(() => {
          player.deadline = null
          player.halt()
          player.stopped(deadline)
        }, deadline - Date.now())
      }
      return Promise.resolve()
    },
  },
}))
// Two files of ten minutes. The first holds two chapters, the second one.
const book = {
  audiobook: {
    manifest: {
      toc: [
        { href: "a.mp3#t=0", title: "One" },
        { href: "a.mp3#t=240", title: "Two" },
        { href: "b.mp3#t=0", title: "Three" },
      ],
      readingOrder: [{ href: "a.mp3" }, { href: "b.mp3" }],
    },
  },
}
vi.mock("@/store/localApi", () => {
  const reads = (value: () => unknown) => ({
    initiate: () => () => ({ unwrap: () => Promise.resolve(value()) }),
    select: () => () => ({ data: value() }),
  })
  const never = { matchPending: () => false, matchFulfilled: () => false }
  return {
    localApi: {
      endpoints: {
        getBook: reads(() => book),
        getBookPreferences: reads(() => ({ audio: { speed: player.rate } })),
        deleteBook: never,
      },
    },
  }
})

const { listenerMiddleware } =
  await import("@/store/listeners/listenerMiddleware")
const { bookshelfSlice } = await import("@/store/slices/bookshelfSlice")
const { sleepTimerSlice } = await import("@/store/slices/sleepTimerSlice")
const { chapterSleepChosen, chapterSleepEnded } = await import("./chapterSleep")

const {
  audioPositionChanged,
  audioTrackChanged,
  isPlayingChanged,
  playerAttached,
} = bookshelfSlice.actions
const MINUTE = 60_000

const makeStore = () =>
  configureStore({
    reducer: {
      bookshelf: bookshelfSlice.reducer,
      sleepTimer: sleepTimerSlice.reducer,
    },
    middleware: (getDefault) =>
      getDefault().prepend(listenerMiddleware.middleware),
  })

describe("a book that sleeps at the end of the chapter", () => {
  let store: ReturnType<typeof makeStore>
  const tracks = ["a.mp3", "b.mp3"].map((relativeUri) => ({
    bookUuid: "sea",
    relativeUri,
    duration: 600,
  }))
  /** The minutes until Swift stops the book. */
  const minutesLeft = () =>
    player.deadline === null ? null : (player.deadline - Date.now()) / MINUTE
  const settle = () => vi.advanceTimersByTimeAsync(1)
  /** The app hears where the player is. */
  const tell = async () => {
    store.dispatch(
      audioTrackChanged({
        track: tracks[player.file] as never,
        index: player.file,
        position: player.position(),
      }),
    )
    await settle()
  }
  const play = async (playing: boolean) => {
    if (playing) player.put(player.file, player.position())
    else player.halt()
    player.playing = playing
    store.dispatch(isPlayingChanged({ isPlaying: playing }))
    await settle()
  }

  beforeEach(async () => {
    vi.useFakeTimers()
    Object.assign(player, { playing: true, rate: 1, paused: 0, deadline: null })
    player.put(0, 60)
    store = makeStore()
    player.stopped = (deadline) => {
      store.dispatch(isPlayingChanged({ isPlaying: false }))
      store.dispatch(sleepTimerSlice.actions.expired({ deadline }))
    }
    store.dispatch(
      playerAttached({
        bookUuid: "sea" as never,
        format: "audiobook",
        tracks: tracks as never,
      }),
    )
    store.dispatch(isPlayingChanged({ isPlaying: true }))
    await tell()
    store.dispatch(chapterSleepChosen())
    await settle()
  })

  afterEach(() => {
    store.dispatch(chapterSleepEnded())
    vi.useRealTimers()
  })

  it("stops when the chapter is over, and is over itself then", async () => {
    expect(minutesLeft()).toBeCloseTo(3, 2)
    await vi.advanceTimersByTimeAsync(3 * MINUTE)
    expect(player.playing).toBe(false)
    expect(player.position()).toBeCloseTo(240, 0)
    // Played on by hand, it does not stop again.
    await play(true)
    expect(player.deadline).toBeNull()
    expect(player.playing).toBe(true)
  })

  it("follows a skip that the app was not told of", async () => {
    await vi.advanceTimersByTimeAsync(MINUTE)
    player.put(0, player.position() - 30)
    await vi.advanceTimersByTimeAsync(2 * MINUTE)
    expect(player.playing).toBe(true)
    await vi.advanceTimersByTimeAsync(MINUTE / 2)
    expect(player.playing).toBe(false)
    expect(player.position()).toBeCloseTo(240, 0)
  })

  it("goes by the speed", async () => {
    player.put(0, 60)
    player.rate = 2
    store.dispatch(audioPositionChanged({ position: 60.1 }))
    await settle()
    expect(minutesLeft()).toBeCloseTo(1.5, 1)
  })

  it("waits while the book is paused", async () => {
    await play(false)
    expect(player.deadline).toBeNull()
    await vi.advanceTimersByTimeAsync(60 * MINUTE)
    await play(true)
    expect(minutesLeft()).toBeCloseTo(3, 1)
  })

  it("takes the chapter that another one was changed for", async () => {
    player.put(1, 0)
    await tell()
    expect(player.playing).toBe(true)
    expect(minutesLeft()).toBeCloseTo(10, 1)
  })

  it("keeps its chapter when the book goes back a little over its start", async () => {
    player.put(1, 0)
    await tell()
    player.put(0, 588)
    await tell()
    expect(minutesLeft()).toBeCloseTo(10.2, 1)
  })

  it("gives way to a time of the clock, and is turned off", async () => {
    const deadline = Date.now() + 5 * MINUTE
    player.deadline = deadline
    store.dispatch(
      sleepTimerSlice.actions.started({ deadline, duration: 5 * MINUTE }),
    )
    await settle()
    expect(player.deadline).toBe(deadline)

    store.dispatch(chapterSleepChosen())
    await settle()
    expect(store.getState().sleepTimer.status).toBe("off")
    expect(minutesLeft()).toBeCloseTo(3, 2)
    store.dispatch(chapterSleepEnded())
    expect(player.deadline).toBeNull()
  })
})
