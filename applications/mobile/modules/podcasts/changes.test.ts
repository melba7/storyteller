// LOFI-FORK: the podcasts section's change notice (see FORK.md).
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  libraryVersion,
  SOON_MS,
  wordsVersion,
  notifyLibraryChanged,
  notifyLibraryChangedSoon,
  onLibraryChanged,
} from "./changes"

describe("library changes", () => {
  it("tells listeners and counts the changes", () => {
    const listener = vi.fn()
    const stop = onLibraryChanged(listener)
    const before = libraryVersion()
    notifyLibraryChanged()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(libraryVersion()).toBe(before + 1)
    stop()
    notifyLibraryChanged()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it("raises the words version only for a change that touches search words", () => {
    const library = libraryVersion()
    const words = wordsVersion()
    notifyLibraryChanged(false)
    expect(libraryVersion()).toBe(library + 1)
    expect(wordsVersion()).toBe(words)
    notifyLibraryChanged()
    expect(libraryVersion()).toBe(library + 2)
    expect(wordsVersion()).toBe(words + 1)
  })

  it("lets a listener stop itself while being told", () => {
    const calls: string[] = []
    const stopFirst = onLibraryChanged(() => {
      calls.push("first")
      stopFirst()
    })
    const stopSecond = onLibraryChanged(() => calls.push("second"))
    notifyLibraryChanged()
    notifyLibraryChanged()
    expect(calls).toEqual(["first", "second", "second"])
    stopSecond()
  })
})

describe("a notice that may wait", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("tells the listeners once, a second later, however often it is called", () => {
    vi.useFakeTimers()
    const listener = vi.fn()
    const stop = onLibraryChanged(listener)
    const before = libraryVersion()
    notifyLibraryChangedSoon()
    notifyLibraryChangedSoon()
    vi.advanceTimersByTime(SOON_MS - 1)
    notifyLibraryChangedSoon()
    expect(listener).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(libraryVersion()).toBe(before + 1)
    vi.advanceTimersByTime(SOON_MS * 3)
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
  })

  it("still counts changed words when a notice without any takes its place", () => {
    vi.useFakeTimers()
    const words = wordsVersion()
    notifyLibraryChangedSoon()
    notifyLibraryChanged(false)
    expect(wordsVersion()).toBe(words + 1)
    notifyLibraryChanged(false)
    vi.advanceTimersByTime(SOON_MS * 3)
    expect(wordsVersion()).toBe(words + 1)
  })

  it("tells at once for a plain notice and drops the waiting one", () => {
    vi.useFakeTimers()
    const listener = vi.fn()
    const stop = onLibraryChanged(listener)
    notifyLibraryChangedSoon()
    notifyLibraryChanged()
    expect(listener).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(SOON_MS * 3)
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
  })

  it("can wait again after it was delivered", () => {
    vi.useFakeTimers()
    const listener = vi.fn()
    const stop = onLibraryChanged(listener)
    notifyLibraryChangedSoon()
    vi.advanceTimersByTime(SOON_MS)
    notifyLibraryChangedSoon()
    vi.advanceTimersByTime(SOON_MS)
    expect(listener).toHaveBeenCalledTimes(2)
    stop()
  })
})
