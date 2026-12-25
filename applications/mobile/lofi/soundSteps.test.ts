// LOFI-FORK: tests for the steps of how much is going on (see FORK.md).
import { describe, expect, it } from "vitest"

import { soundSteps } from "./soundSteps"

const chosen = (intensity: number) =>
  soundSteps(intensity)
    .filter((step) => step.chosen)
    .map((step) => step.label)

describe("how much is going on in the atmosphere", () => {
  it("has a word of its own for every step", () => {
    const labels = soundSteps(0.75).map((step) => step.label)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it("ticks the usual one, and the nearest to one set with the old slider", () => {
    expect(chosen(0.75)).toEqual(["Most of the Scene"])
    expect(chosen(0.35)).toEqual(["Sparse"])
    expect(chosen(1)).toEqual(["The Whole Scene"])
  })
})
