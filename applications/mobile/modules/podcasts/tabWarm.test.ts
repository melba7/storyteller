import { describe, expect, it } from "vitest"

import { SEEN_FIRST_MS, backgroundDrawDelay, drawnNow } from "./tabWarm"

describe("backgroundDrawDelay", () => {
  it("waits until the page one sees stands", () => {
    for (const tab of ["(home)", "(new)", "(library)", "(search)"] as const) {
      expect(backgroundDrawDelay(tab)).toBeGreaterThanOrEqual(SEEN_FIRST_MS)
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
