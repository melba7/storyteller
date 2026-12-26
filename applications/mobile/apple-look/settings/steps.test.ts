// LOFI-FORK: the numbers of the settings pages (see FORK.md).
import { describe, expect, it } from "vitest"

import { steppedValue } from "./steps"

describe("a number with minus and plus", () => {
  const seconds = { min: 1, max: 30, step: 1 }
  const size = { min: 0.7, max: 2, step: 0.05 }

  it("goes one step and stops at its ends", () => {
    expect(steppedValue(10, 1, seconds)).toBe(11)
    expect(steppedValue(1, -1, seconds)).toBe(1)
    expect(steppedValue(30, 1, seconds)).toBe(30)
  })

  it("comes back to the exact number it started from", () => {
    let value = 1
    for (let i = 0; i < 12; i++) value = steppedValue(value, 1, size)
    expect(value).toBe(1.6)
    for (let i = 0; i < 12; i++) value = steppedValue(value, -1, size)
    expect(value).toBe(1)
  })

  it("takes a saved number that lies between two steps along", () => {
    expect(steppedValue(1.02, 1, size)).toBe(1.07)
    expect(steppedValue(1.98, 1, size)).toBe(2)
  })
})
