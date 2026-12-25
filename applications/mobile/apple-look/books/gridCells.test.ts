// LOFI-FORK: where the covers of a grid stand in a list of equal columns (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { cellShift, rowOf, rowWidth } from "./gridCells"

// Only its type is used, but it reads the page's size with React Native.
vi.mock("@/podcasts/usePageFrame", () => ({}))

const OPEN = { columns: 6, cell: 119, gap: 16, middle: 16 }
const OPEN_ROW = 6 * 119 + 5 * 16
const BENT = { columns: 6, cell: 102.5, gap: 16, middle: 32 }

/** Where each cover of a row begins and ends in its own column's share. */
function inShares(frame: typeof OPEN) {
  const share = rowWidth(frame) / frame.columns
  return Array.from({ length: frame.columns }, (_, column) => {
    const from = cellShift(frame, column)
    return { from, to: from + frame.cell, share }
  })
}

describe("a grid's covers", () => {
  it("stand the gap apart, the first at the left end and the last at the right end", () => {
    expect(rowWidth(OPEN)).toBe(OPEN_ROW)
    const share = OPEN_ROW / 6
    const starts = [0, 1, 2, 3, 4, 5].map(
      (column) => column * share + cellShift(OPEN, column),
    )
    const wanted = [0, 135, 270, 405, 540, 675]
    starts.forEach((start, column) => {
      expect(start).toBeCloseTo(wanted[column]!)
    })
  })

  it("leave the fold free in the middle while the phone is half folded", () => {
    expect(rowWidth(BENT)).toBe(711)
    const share = 711 / 6
    const third = 2 * share + cellShift(BENT, 2) + BENT.cell
    const fourth = 3 * share + cellShift(BENT, 3)
    expect(fourth - third).toBeCloseTo(32)
    expect((third + fourth) / 2).toBeCloseTo(711 / 2)
  })

  it("never leave their column, where a finger would not find them", () => {
    for (const { from, to, share } of [...inShares(OPEN), ...inShares(BENT)]) {
      expect(from).toBeGreaterThanOrEqual(-0.001)
      expect(to).toBeLessThanOrEqual(share + 0.001)
    }
  })

  it("know the places of their row", () => {
    expect(rowOf(0, 3)).toEqual([0, 3])
    expect(rowOf(5, 3)).toEqual([3, 6])
  })
})
