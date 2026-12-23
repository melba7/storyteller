import { describe, expect, it } from "vitest"

import {
  SLIDE_IN_MS,
  AFTER_SLIDE_START_MS,
  SLIDE_FALLBACK_MS,
  backgroundDrawDelay,
  drawnNow,
  onSlideStart,
  shownWaits,
  slideStarted,
} from "./tabWarm"

describe("backgroundDrawDelay", () => {
  it("waits until the section has slid in", () => {
    for (const tab of ["(home)", "(new)", "(library)", "(search)"] as const) {
      expect(backgroundDrawDelay(tab)).toBeGreaterThanOrEqual(SLIDE_IN_MS)
    }
  })

  it("gives each tab its own moment, in the tab bar's order", () => {
    const delays = (["(home)", "(new)", "(library)", "(search)"] as const).map(
      backgroundDrawDelay,
    )
    expect(new Set(delays).size).toBe(4)
    expect([...delays].sort((a, b) => a - b)).toEqual(delays)
  })
})

describe("drawnNow", () => {
  it("draws the tab one sees at once", () => {
    expect(drawnNow(false, true)).toBe(true)
  })

  it("waits while the tab is behind another", () => {
    expect(drawnNow(false, false)).toBe(false)
  })

  it("never takes a drawn tab back when another one is chosen", () => {
    expect(drawnNow(true, false)).toBe(true)
  })
})

describe("shownWaits", () => {
  it("lets the tab one sees wait while the section slides in from Books", () => {
    expect(shownWaits(10_000, 9_900)).toBe(true)
  })

  it("draws it at once when the app opens on it", () => {
    expect(shownWaits(10_000, null)).toBe(false)
  })

  it("draws it at once long after a switch", () => {
    expect(shownWaits(10_000, 5_000)).toBe(false)
  })

  it("draws a moment after the slide starts, and anyway if it never does", () => {
    expect(AFTER_SLIDE_START_MS).toBeGreaterThanOrEqual(250)
    expect(SLIDE_FALLBACK_MS).toBeGreaterThan(AFTER_SLIDE_START_MS)
  })
})

describe("onSlideStart", () => {
  it("tells each waiting tab once when the slide starts", () => {
    let told = 0
    onSlideStart(() => told++)
    slideStarted()
    slideStarted()
    expect(told).toBe(1)
  })

  it("tells no tab that stopped waiting", () => {
    let told = 0
    const stop = onSlideStart(() => told++)
    stop()
    slideStarted()
    expect(told).toBe(0)
  })
})
