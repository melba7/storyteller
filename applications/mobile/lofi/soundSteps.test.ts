// LOFI-FORK: tests for the steps of how much is going on (see FORK.md).
import { describe, expect, it } from "vitest"

import { soundSteps } from "./soundSteps"

const chosen = (intensity: number) =>
  soundSteps(intensity, 0.75)
    .filter((step) => step.chosen)
    .map((step) => step.label)

describe("how much is going on in the atmosphere", () => {
  it("has a word of its own for every step", () => {
    const labels = soundSteps(0.75, 0.75).map((step) => step.label)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it("ticks the usual one, and the nearest to one set with the old slider", () => {
    expect(chosen(0.75)).toEqual(["Most of the Scene"])
    expect(chosen(0.35)).toEqual(["Sparse"])
    expect(chosen(1)).toEqual(["The Whole Scene"])
  })

  it("knows the usual one, so that one finds back to it", () => {
    const usual = soundSteps(0, 0.8).filter((step) => step.usual)
    expect(usual.map((step) => step.label)).toEqual(["Most of the Scene"])
  })
})
