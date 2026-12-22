// LOFI-FORK: the podcasts section's player rules (see FORK.md).
import { describe, expect, it } from "vitest"

import { ownTime, speedFor } from "./listenSpeed"

describe("the listener's own time", () => {
  it("is shorter at a faster speed and longer at a slower one", () => {
    expect(ownTime(1800, 1.5)).toBe(1200)
    expect(ownTime(1800, 0.5)).toBe(3600)
    expect(ownTime(1800, 1)).toBe(1800)
  })

  it("is the episode's time when the speed is no real one", () => {
    expect(ownTime(1800, 0)).toBe(1800)
    expect(ownTime(1800, Number.NaN)).toBe(1800)
  })
})

describe("the speed an episode plays at", () => {
  it("is its show's own, or else the listener's", () => {
    expect(speedFor(2, 1.5)).toBe(2)
    expect(speedFor(null, 1.5)).toBe(1.5)
    expect(speedFor(undefined, 1.5)).toBe(1.5)
  })
})
