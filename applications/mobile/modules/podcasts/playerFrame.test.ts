// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { describe, expect, it } from "vitest"

import { orderRowHeight, rowHeightFor } from "./playerFrame"

describe("rowHeightFor", () => {
  it("is as written up to the text size it was written for", () => {
    expect(rowHeightFor(56, 1.118)).toBe(56)
    expect(rowHeightFor(76, 1)).toBe(76)
    expect(rowHeightFor(76, 0.8)).toBe(76)
  })
  it("grows with larger text and stops at 1.5 times iOS's normal size", () => {
    expect(rowHeightFor(64, 1.2)).toBe(69)
    expect(rowHeightFor(64, 3)).toBe(86)
  })
})

describe("orderRowHeight", () => {
  it("is 56 at Mo's text size and grows with the words", () => {
    expect(orderRowHeight(1)).toBe(56)
    expect(orderRowHeight(1.118)).toBe(56)
    expect(orderRowHeight(1.353)).toBe(68)
  })
  it("has room for a second line of the title at the accessibility sizes", () => {
    // Two lines of 20.57 and one of 17.88, each 1.5 times as high.
    const words = (2 * 20.57 + 17.88) * 1.5
    expect(orderRowHeight(1.5)).toBeLessThan(words)
    expect(orderRowHeight(1.6)).toBeGreaterThan(words + 12)
    expect(orderRowHeight(3.1)).toBe(orderRowHeight(1.6))
  })
})
