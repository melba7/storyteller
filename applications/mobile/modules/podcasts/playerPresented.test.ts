// LOFI-FORK: the podcasts section's player (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

describe("running something once the player's sheet has finished sliding up", () => {
  type Presented = typeof import("./playerPresented")
  let presented: Presented

  beforeEach(async () => {
    vi.useFakeTimers()
    vi.resetModules()
    presented = await import("./playerPresented")
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it("waits for the sheet's end, and runs once", () => {
    const run = vi.fn()
    presented.whenPlayerPresented(run)
    vi.advanceTimersByTime(300)
    expect(run).not.toHaveBeenCalled()
    presented.playerPresented()
    expect(run).toHaveBeenCalledTimes(1)
    presented.playerPresented()
    vi.advanceTimersByTime(presented.PRESENTED_FALLBACK_MS)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it("runs anyway when the sheet's end is never reported", () => {
    const run = vi.fn()
    presented.whenPlayerPresented(run)
    vi.advanceTimersByTime(presented.PRESENTED_FALLBACK_MS - 1)
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it("does not run when the player is gone before it was presented", () => {
    const run = vi.fn()
    const cancel = presented.whenPlayerPresented(run)
    cancel()
    presented.playerPresented()
    vi.advanceTimersByTime(presented.PRESENTED_FALLBACK_MS)
    expect(run).not.toHaveBeenCalled()
  })

  it("a sheet's end with nobody waiting is forgotten, not kept for the next player", () => {
    presented.playerPresented()
    const run = vi.fn()
    presented.whenPlayerPresented(run)
    expect(run).not.toHaveBeenCalled()
    presented.playerPresented()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it("a newer wait replaces an older one", () => {
    const first = vi.fn()
    const second = vi.fn()
    presented.whenPlayerPresented(first)
    presented.whenPlayerPresented(second)
    presented.playerPresented()
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it("a throwing task does not break the sheet's end", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    presented.whenPlayerPresented(() => {
      throw new Error("no router")
    })
    expect(() => presented.playerPresented()).not.toThrow()
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})
