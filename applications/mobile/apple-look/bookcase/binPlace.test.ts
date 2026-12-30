// LOFI-FORK: the bin that shows while something is carried on the bookcase (see docs/PLAN.md BS6).
import { describe, expect, it } from "vitest"

import { BIN, binFrame, overBin } from "./binPlace"

describe("overBin", () => {
  const frame = binFrame(390, 844)

  it("stands in the middle, over the tab bar and the mini player", () => {
    expect(frame.left).toBe(95)
    expect(frame.top + frame.height).toBe(844 - BIN.overBottom)
  })

  it("is over the bin a little around it, and not at the screen's bottom edge", () => {
    expect(overBin(195, frame.top + 20, 390, 844)).toBe(true)
    expect(overBin(80, frame.top - 10, 390, 844)).toBe(true)
    expect(overBin(20, frame.top + 20, 390, 844)).toBe(false)
    expect(overBin(195, 830, 390, 844)).toBe(false)
  })
})
