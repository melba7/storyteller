// LOFI-FORK: what one does not see changes after what one sees (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { FIRST_TURN_MS, NEXT_TURN_MS, inTurn } from "./turns"

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.runAllTimers()
  vi.useRealTimers()
})

describe("inTurn", () => {
  it("lets the page one sees come first, then one after the other", () => {
    const done: string[] = []
    for (const tab of ["new", "library", "search"]) {
      inTurn(() => done.push(tab))
    }
    vi.advanceTimersByTime(FIRST_TURN_MS - 1)
    expect(done).toEqual([])
    vi.advanceTimersByTime(1)
    expect(done).toEqual(["new"])
    vi.advanceTimersByTime(NEXT_TURN_MS)
    expect(done).toEqual(["new", "library"])
    vi.advanceTimersByTime(NEXT_TURN_MS)
    expect(done).toEqual(["new", "library", "search"])
  })

  it("leaves out what has changed by itself meanwhile", () => {
    const go = vi.fn()
    const leave = inTurn(go)
    leave()
    vi.runAllTimers()
    expect(go).not.toHaveBeenCalled()
  })

  it("waits anew for the next switch", () => {
    inTurn(() => {})
    vi.runAllTimers()
    const go = vi.fn()
    inTurn(go)
    vi.advanceTimersByTime(FIRST_TURN_MS - 1)
    expect(go).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(go).toHaveBeenCalledOnce()
  })
})
