import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { RESTS_MS, restWatch } from "./restWatch"

describe("a hand on the empty part under the page", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("puts the bars away when it stays, once", () => {
    const onRest = vi.fn()
    const watch = restWatch()
    watch.down(["1"], onRest)
    vi.advanceTimersByTime(RESTS_MS - 1)
    expect(onRest).not.toHaveBeenCalled()
    // A tap on the page brings the bars back while the hand is still there. They stay then.
    vi.advanceTimersByTime(60_000)
    watch.up(["1"])
    expect(onRest).toHaveBeenCalledTimes(1)
  })

  it("does nothing when it only touches the glass", () => {
    const onRest = vi.fn()
    const watch = restWatch()
    watch.down(["1"], onRest)
    vi.advanceTimersByTime(120)
    watch.up(["1"])
    vi.runAllTimers()
    expect(onRest).not.toHaveBeenCalled()
  })

  it("counts for each finger of its own", () => {
    // Both thumbs hold the phone. One lets go at once.
    const onRest = vi.fn()
    const watch = restWatch()
    watch.down(["1"], onRest)
    watch.down(["2"], onRest)
    watch.up(["1"])
    vi.runAllTimers()
    expect(onRest).toHaveBeenCalledTimes(1)
  })

  it("is forgotten when the book is closed", () => {
    const onRest = vi.fn()
    const watch = restWatch()
    watch.down(["1", "2"], onRest)
    watch.stop()
    vi.runAllTimers()
    expect(onRest).not.toHaveBeenCalled()
  })
})
