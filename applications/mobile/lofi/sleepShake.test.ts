// LOFI-FORK: tests for the shake that adds time to a book's sleep timer (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { beforeEach, describe, expect, it, vi } from "vitest"

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return {
    /** Shakes the phone. */
    shake: () => {},
    /** What the watch over the phone's movement was told, in order. */
    watch: [] as string[],
    /** What the audio player was told. */
    player: [] as string[],
  }
})
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@/logger", () => ({ logger: { error() {} } }))
vi.mock("@/modules/podcasts/index", () => ({
  Podcasts: {
    addListener: (name: string, listener: () => void) => {
      if (name === "onShake") phone.shake = listener
    },
    watchBookShakes: (timer: string) => {
      phone.watch.push(timer)
      return Promise.resolve()
    },
  },
}))
// The selectors come with the whole database behind them; this is the one that is used here.
vi.mock("@/store/selectors/bookshelfSelectors", () => ({
  getIsPlaying: (state: { bookshelf: { isPlaying: boolean } }) =>
    state.bookshelf.isPlaying,
}))
vi.mock("@/modules/readium", () => ({
  Storyteller: {
    play: () => {
      phone.player.push("play")
      return Promise.resolve()
    },
  },
}))

import { listenerMiddleware } from "@/store/listeners/listenerMiddleware"
import { sleepTimerSlice } from "@/store/slices/sleepTimerSlice"

import { SHAKE_MS } from "./sleepShake"

const { started, cancelled, expired, promptShown } = sleepTimerSlice.actions
const MINUTES = 60_000

/** The part of the app's store these listeners look at. */
function makeStore() {
  const bookshelf = (
    state = { isPlaying: true },
    action: { type: string; isPlaying?: boolean },
  ) =>
    action.type === "test/playing" && action.isPlaying !== undefined
      ? { isPlaying: action.isPlaying }
      : state
  return configureStore({
    reducer: { sleepTimer: sleepTimerSlice.reducer, bookshelf },
    middleware: (getDefault) =>
      getDefault().prepend(listenerMiddleware.middleware),
  })
}

/** The timer ran out: the player paused the book and told the app. */
function runOut(store: ReturnType<typeof makeStore>, deadline: number) {
  store.dispatch({ type: "test/playing", isPlaying: false })
  store.dispatch(expired({ deadline }))
}

describe("a shake of the phone while a book's sleep timer runs", () => {
  let store: ReturnType<typeof makeStore>
  let deadline: number

  beforeEach(() => {
    phone.watch = []
    phone.player = []
    store = makeStore()
    deadline = Date.now() + 10 * MINUTES
  })

  it("adds five minutes and keeps the length the timer was set to", () => {
    store.dispatch(started({ deadline, duration: 10 * MINUTES }))
    phone.shake()
    expect(store.getState().sleepTimer).toMatchObject({
      status: "running",
      deadline: deadline + 5 * MINUTES,
      duration: 10 * MINUTES,
    })
    phone.shake()
    expect(store.getState().sleepTimer).toMatchObject({
      deadline: deadline + 2 * SHAKE_MS,
    })
    expect(phone.player).toEqual([])
  })

  it("plays on for five minutes when the timer has just run out", () => {
    store.dispatch(started({ deadline, duration: 10 * MINUTES }))
    runOut(store, deadline)
    const before = Date.now()
    phone.shake()
    const timer = store.getState().sleepTimer
    expect(timer).toMatchObject({ status: "running", duration: 10 * MINUTES })
    if (timer.status !== "running") throw new Error("not running")
    expect(timer.deadline).toBeGreaterThanOrEqual(before + SHAKE_MS)
    expect(timer.deadline).toBeLessThanOrEqual(Date.now() + SHAKE_MS)
    expect(phone.player).toEqual(["play"])
  })

  it("answers the question that asks whether to start it again", () => {
    store.dispatch(started({ deadline, duration: 10 * MINUTES }))
    runOut(store, deadline)
    store.dispatch(promptShown())
    phone.shake()
    expect(store.getState().sleepTimer.status).toBe("running")
    expect(phone.player).toEqual(["play"])
  })

  it("leaves a book alone that was started again by hand", () => {
    store.dispatch(started({ deadline, duration: 10 * MINUTES }))
    runOut(store, deadline)
    store.dispatch({ type: "test/playing", isPlaying: true })
    phone.shake()
    expect(store.getState().sleepTimer.status).toBe("expired")
    expect(phone.player).toEqual([])
  })

  it("does nothing once the timer is off", () => {
    store.dispatch(started({ deadline, duration: 10 * MINUTES }))
    store.dispatch(cancelled())
    phone.shake()
    expect(store.getState().sleepTimer.status).toBe("off")
  })

  it("has the phone watched only while a shake counts", () => {
    store.dispatch({ type: "anything else" })
    expect(phone.watch).toEqual([])
    store.dispatch(started({ deadline, duration: 10 * MINUTES }))
    store.dispatch(started({ deadline: deadline + 1, duration: 10 * MINUTES }))
    expect(phone.watch).toEqual(["running"])
    runOut(store, deadline + 1)
    store.dispatch(promptShown())
    expect(phone.watch).toEqual(["running", "ended"])
    phone.shake()
    store.dispatch(cancelled())
    expect(phone.watch).toEqual(["running", "ended", "running", "off"])
  })
})
