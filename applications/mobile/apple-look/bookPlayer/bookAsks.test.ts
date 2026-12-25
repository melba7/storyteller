// LOFI-FORK: what one has just asked the books' player for (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { type BookPlayer, createBookAsks } from "./bookAsks"

const settled = () => vi.advanceTimersByTimeAsync(0)

/** A player whose calls end when the test says so. */
function slowPlayer() {
  const calls: string[] = []
  const ends: (() => void)[] = []
  const call = (name: string) => {
    calls.push(name)
    return new Promise<void>((resolve) => {
      ends.push(resolve)
    })
  }
  const player: BookPlayer = {
    play: (rewind) => call(rewind ? "play, a little before" : "play"),
    pause: () => call("pause"),
    seekBy: (seconds) => call(`seek ${seconds}`),
  }
  return {
    player,
    calls,
    /** Ends the oldest call that still runs. */
    end: async () => {
      ends.shift()?.()
      await settled()
    },
  }
}

describe("play and pause of a book", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it("shows at the tap what was asked for, until the player says it", async () => {
    const { player, calls } = slowPlayer()
    const asks = createBookAsks(player)
    const seen: (boolean | null)[] = []
    asks.subscribe(() => seen.push(asks.get()))
    asks.play(true)
    expect(calls).toEqual(["play, a little before"])
    expect(asks.get()).toBe(true)
    // While it waits for the first sound the player says that it does not play.
    asks.told(false)
    expect(asks.get()).toBe(true)
    asks.told(true)
    expect(asks.get()).toBeNull()
    expect(seen).toEqual([true, null])
  })

  it("believes a player that says nothing for three seconds", async () => {
    const asks = createBookAsks(slowPlayer().player)
    asks.play(true)
    await vi.advanceTimersByTimeAsync(2900)
    expect(asks.get()).toBe(true)
    await vi.advanceTimersByTimeAsync(200)
    expect(asks.get()).toBeNull()
  })

  it("does not let a play that still goes back a little sound after the pause", async () => {
    const { player, calls, end } = slowPlayer()
    const asks = createBookAsks(player)
    asks.play(true)
    asks.pause()
    expect(asks.get()).toBe(false)
    expect(calls).toEqual(["play, a little before", "pause"])
    // The play is through only now, and the sound would be on.
    await end()
    expect(calls).toEqual(["play, a little before", "pause", "pause"])
  })

  it("lets the last of three quick taps count", async () => {
    const { player, calls, end } = slowPlayer()
    const asks = createBookAsks(player)
    asks.play(true)
    asks.pause()
    asks.play(true)
    await end()
    expect(calls).toEqual([
      "play, a little before",
      "pause",
      "play, a little before",
    ])
    expect(asks.get()).toBe(true)
  })

  it("forgets what was asked for when another book opens", () => {
    const asks = createBookAsks(slowPlayer().player)
    asks.play(true)
    asks.forget()
    expect(asks.get()).toBeNull()
  })

  it("turns back when the player cannot play", async () => {
    const asks = createBookAsks({
      ...slowPlayer().player,
      play: () => Promise.reject(new Error("no sound")),
    })
    asks.play(true)
    expect(asks.get()).toBe(true)
    await settled()
    expect(asks.get()).toBeNull()
  })
})

describe("quick skips in a book", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it("goes on with what was tapped while the player was still on its way", async () => {
    const { player, calls, end } = slowPlayer()
    const asks = createBookAsks(player)
    asks.skip(30)
    asks.skip(30)
    asks.skip(30)
    expect(calls).toEqual(["seek 30"])
    await end()
    expect(calls).toEqual(["seek 30", "seek 60"])
    await end()
    asks.skip(-15)
    expect(calls).toEqual(["seek 30", "seek 60", "seek -15"])
  })

  it("skips again after one that failed", async () => {
    const calls: number[] = []
    const asks = createBookAsks({
      ...slowPlayer().player,
      seekBy: (seconds) => {
        calls.push(seconds)
        return calls.length === 1
          ? Promise.reject(new Error("no file"))
          : Promise.resolve()
      },
    })
    asks.skip(30)
    await settled()
    asks.skip(30)
    expect(calls).toEqual([30, 30])
  })
})
