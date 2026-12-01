// LOFI-FORK: the podcasts section's change notice for screens (see FORK.md).
import { afterEach, describe, expect, it, vi } from "vitest"

import { notifyLibraryChanged, onLibraryChanged } from "./changes"
import {
  getSnapshot,
  screensActive,
  setActive,
  subscribe,
} from "./screenChanges"

afterEach(() => setActive(true))

describe("screen changes", () => {
  it("tells the screens at once while the app is in front", () => {
    const listener = vi.fn()
    const stop = subscribe(listener)
    const before = getSnapshot()
    notifyLibraryChanged()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(getSnapshot()).toBe(before + 1)
    stop()
  })

  it("holds still while the app is not in front, and tells once on return", () => {
    const listener = vi.fn()
    const stop = subscribe(listener)
    const before = getSnapshot()
    setActive(false)
    notifyLibraryChanged()
    notifyLibraryChanged()
    notifyLibraryChanged()
    expect(listener).not.toHaveBeenCalled()
    expect(getSnapshot()).toBe(before)
    setActive(true)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(getSnapshot()).toBe(before + 3)
    stop()
  })

  it("says nothing on return when the library did not change", () => {
    const listener = vi.fn()
    const stop = subscribe(listener)
    setActive(false)
    setActive(true)
    expect(listener).not.toHaveBeenCalled()
    stop()
  })

  it("lets a screen that opens meanwhile start from the held version", () => {
    // The screen reads once when it mounts, whatever the version; the held version only
    // decides when it reads again.
    setActive(false)
    notifyLibraryChanged()
    const held = getSnapshot()
    const listener = vi.fn()
    const stop = subscribe(listener)
    expect(getSnapshot()).toBe(held)
    setActive(true)
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
  })

  it("leaves other listeners of the library to hear every change", () => {
    const other = vi.fn()
    const stop = onLibraryChanged(other)
    setActive(false)
    notifyLibraryChanged()
    expect(other).toHaveBeenCalledTimes(1)
    stop()
  })

  it("counts only the background and inactive states as not in front", () => {
    expect(screensActive("active")).toBe(true)
    expect(screensActive("unknown")).toBe(true)
    expect(screensActive("inactive")).toBe(false)
    expect(screensActive("background")).toBe(false)
  })
})
