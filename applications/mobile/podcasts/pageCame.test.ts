// LOFI-FORK: when a page that was opened has come (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { SLIDES_MS, STANDS_MS, whenPageCame } from "./pageCame"

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function page() {
  const listeners = new Set<() => void>()
  return {
    listeners,
    slides: () => listeners.forEach((listener) => listener()),
    addListener: (_type: "transitionStart", listener: () => void) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

describe("whenPageCame", () => {
  it("waits until the slide is on its way", () => {
    const came = vi.fn()
    const opened = page()
    whenPageCame(opened, came)
    vi.advanceTimersByTime(500)
    opened.slides()
    // Not at the start: the page's work would get in front of the slide's first picture.
    vi.advanceTimersByTime(SLIDES_MS - 1)
    expect(came).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(came).toHaveBeenCalledOnce()
    vi.runAllTimers()
    expect(came).toHaveBeenCalledOnce()
  })

  it("does not wait for a slide that never comes", () => {
    const came = vi.fn()
    whenPageCame(undefined, came)
    vi.advanceTimersByTime(STANDS_MS)
    expect(came).toHaveBeenCalledOnce()
  })

  it("forgets a page that is closed before", () => {
    const came = vi.fn()
    const opened = page()
    whenPageCame(opened, came)()
    vi.runAllTimers()
    expect(came).not.toHaveBeenCalled()
    expect(opened.listeners.size).toBe(0)
  })
})
