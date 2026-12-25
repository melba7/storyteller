// LOFI-FORK: the podcasts section's episode rows (see docs/POLISH-DESIGN.md, FORK.md).
import { describe, expect, it } from "vitest"

import { BUTTON } from "@/apple-look/look"

import { ORDER_ROW, ROW_END, orderTitleLines } from "./episodeRowSize"

describe("the words of a row in an order", () => {
  /** Where a row ends on the closed phone, and where its cover starts. */
  const end = 362
  const start = 20

  it("end where the square of the dots and of the grip begins, 12 before the symbol", () => {
    const words = end - ROW_END
    expect(words).toBe(330)
    // The grip is about 18 wide, in the middle of its square.
    const grip = words + BUTTON.touch / 2 - 18 / 2
    expect(grip - words).toBeGreaterThanOrEqual(12)
    expect(grip - words).toBeLessThan(14)
  })

  it("have most of the row, on two lines, on three with very large text", () => {
    const words = end - ROW_END - start - ORDER_ROW.picture - ORDER_ROW.gap
    expect(words).toBe(250)
    expect([1, 1.118, 1.5].map(orderTitleLines)).toEqual([2, 2, 2])
    expect([1.6, 3.1].map(orderTitleLines)).toEqual([3, 3])
  })
})
