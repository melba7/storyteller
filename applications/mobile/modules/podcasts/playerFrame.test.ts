// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { describe, expect, it } from "vitest"

import { actionGap, rowHeightFor } from "./playerFrame"

describe("rowHeightFor", () => {
  it("is unchanged at the default text size", () => {
    expect(rowHeightFor(76, 1)).toBe(76)
    expect(rowHeightFor(76, 0.8)).toBe(76)
  })
  it("grows with the text and stops at 1.5 times", () => {
    expect(rowHeightFor(64, 1.2)).toBe(77)
    expect(rowHeightFor(64, 3)).toBe(96)
  })
})

describe("actionGap", () => {
  it("keeps 16 when the buttons fit", () => {
    expect(actionGap(null, 5)).toBe(16)
    expect(actionGap(304, 5)).toBe(16)
    expect(actionGap(400, 5)).toBe(16)
  })
  it("tightens in a narrow row", () => {
    expect(actionGap(288, 5)).toBe(12)
  })
  it("never goes under 4 and handles a single button", () => {
    expect(actionGap(200, 5)).toBe(4)
    expect(actionGap(100, 1)).toBe(16)
  })
})
