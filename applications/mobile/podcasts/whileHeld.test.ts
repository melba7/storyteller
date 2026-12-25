// LOFI-FORK: what begins before the finger is gone (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { RESTS_MS, whileHeld } from "./whileHeld"

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe("whileHeld", () => {
  it("begins while the finger rests, before it is gone", () => {
    const ready = vi.fn()
    const tile = whileHeld(ready)
    tile.onPressIn()
    vi.advanceTimersByTime(RESTS_MS)
    expect(ready).toHaveBeenCalledOnce()
    tile.onPressOut()
    vi.runAllTimers()
    expect(ready).toHaveBeenCalledOnce()
  })

  it("does nothing for a finger that goes on at once to scroll", () => {
    const ready = vi.fn()
    const tile = whileHeld(ready)
    tile.onPressIn()
    vi.advanceTimersByTime(RESTS_MS - 1)
    tile.onPressOut()
    vi.runAllTimers()
    expect(ready).not.toHaveBeenCalled()
  })

  it("begins only for the tile that was touched last", () => {
    const first = vi.fn()
    const second = vi.fn()
    whileHeld(first).onPressIn()
    whileHeld(second).onPressIn()
    vi.runAllTimers()
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledOnce()
  })
})
