import { describe, expect, it } from "vitest"

import {
  SLIDE_IN_MS,
  SHOWN_AFTER_SLIDE_MS,
  backgroundDrawDelay,
  drawnNow,
  shownWaits,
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

  it("waits about as long as the slide", () => {
    expect(SHOWN_AFTER_SLIDE_MS).toBeLessThan(SLIDE_IN_MS)
    expect(SHOWN_AFTER_SLIDE_MS).toBeGreaterThanOrEqual(300)
  })
})
