// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { describe, expect, it } from "vitest"

import { orderRowHeight, orderRowRoom, rowHeightFor } from "./playerFrame"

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
  /** One line of the title and the grey line, as `queueTitle` and `caption` are written. */
  const TITLE = 20.57
  const FACTS = 17.88
  const scale = (fontScale: number) => Math.min(1.5, Math.max(1, fontScale))
  /** How high a row comes out whose title has this many lines. */
  const row = (lines: number, fontScale: number) =>
    Math.max(
      orderRowHeight(fontScale),
      (lines * TITLE + FACTS) * scale(fontScale) + 2 * orderRowRoom(fontScale),
    )

  it("is 56 at Mo's text size for a title on one line and grows with the words", () => {
    expect(orderRowHeight(1)).toBe(56)
    expect(orderRowHeight(1.118)).toBe(56)
    expect(orderRowHeight(1.353)).toBe(68)
    for (const fontScale of [0.8, 1, 1.118, 1.235, 1.353, 1.5, 3.1]) {
      // The words with the room around them are never higher than that, so it is exact.
      expect(row(1, fontScale), String(fontScale)).toBe(
        orderRowHeight(fontScale),
      )
    }
  })
  it("follows a longer title: 76 for two lines, more with larger text", () => {
    expect(row(2, 1)).toBeCloseTo(76, 0)
    expect(row(2, 1.118)).toBeCloseTo(79, 0)
    expect(row(2, 1.5)).toBeCloseTo(106.5, 0)
    // Three with very large text.
    expect(row(3, 3.1)).toBeCloseTo(137.4, 0)
  })
  it("keeps the same room over and under one line and two", () => {
    for (const fontScale of [1, 1.118, 1.353, 1.5, 3.1]) {
      const words = (TITLE + FACTS) * scale(fontScale)
      const free = (orderRowHeight(fontScale) - words) / 2
      expect(orderRowRoom(fontScale)).toBeGreaterThan(free - 0.51)
      expect(orderRowRoom(fontScale)).toBeLessThanOrEqual(free)
    }
  })
})
