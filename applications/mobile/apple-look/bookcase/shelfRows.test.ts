// LOFI-FORK: how the books of a shelf fill its rows (see docs/PLAN.md BS2, FORK.md).
import { describe, expect, it } from "vitest"

import {
  ON_PLANK_GAP,
  PLANK_INSIDE,
  dropIndex,
  itemWidth,
  placeOnRows,
  rowCount,
  shelfSizes,
} from "./shelfRows"

describe("shelfSizes", () => {
  it("fits four or five covers on a phone's plank and more on a wider one", () => {
    const phone = shelfSizes(358, 1.5)
    const wide = shelfSizes(760, 1.5)
    expect(phone.cover).toBeGreaterThan(55)
    expect(phone.cover).toBeLessThan(80)
    expect(wide.cover).toBeLessThanOrEqual(92)
    const fits = (inner: number, cover: number) =>
      Math.floor(
        (inner - 2 * PLANK_INSIDE + ON_PLANK_GAP) / (cover + 5 + ON_PLANK_GAP),
      )
    expect(fits(358, phone.cover)).toBeGreaterThanOrEqual(4)
    expect(fits(760, wide.cover)).toBeGreaterThan(fits(358, phone.cover))
  })

  it("never gives a cover no width in a very narrow window", () => {
    expect(shelfSizes(120, 1.5).cover).toBeGreaterThan(0)
  })
})

describe("placeOnRows", () => {
  const book = itemWidth({ type: "book" }, 60)

  it("starts a new row when the next one does not fit", () => {
    const placed = placeOnRows([book, book, book, book, book, book], 300)
    expect(placed.map(({ row }) => row)).toEqual([0, 0, 0, 0, 1, 1])
    expect(placed[4]?.x).toBe(PLANK_INSIDE)
    expect(rowCount(placed)).toBe(2)
  })

  it("keeps a thing too wide for any row on a row of its own", () => {
    expect(placeOnRows([500, 20], 300).map(({ row }) => row)).toEqual([0, 1])
  })

  it("has one row when the shelf is empty", () => {
    expect(rowCount(placeOnRows([], 300))).toBe(1)
  })
})

describe("dropIndex", () => {
  const placed = placeOnRows([65, 65, 65, 65, 65, 65], 300)

  it("goes before the thing whose middle is right of the finger", () => {
    expect(dropIndex(placed, 0, 12)).toBe(0)
    expect(dropIndex(placed, 0, 90)).toBe(1)
    expect(dropIndex(placed, 1, 200)).toBe(6)
  })

  it("goes at the end under the last row, and first on an empty shelf", () => {
    expect(dropIndex(placed, 3, 20)).toBe(6)
    expect(dropIndex([], 0, 20)).toBe(0)
  })
})
