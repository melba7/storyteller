// LOFI-FORK: which rows of the bookcase are drawn (see docs/PLAN.md BS2, FORK.md).
import { describe, expect, it } from "vitest"

import { STEP, rowTops, rowsSeen, seenAround, seenFirst } from "./shelfWindow"

const ROW = 138

describe("the rows that are drawn", () => {
  it("are those on the screen and some around it, however many books there are", () => {
    // 600 books, four in a row, on a closed iPhone Duo.
    const drawn = (scrolled: number) =>
      rowsSeen(36, ROW, 150, seenAround(Math.floor(scrolled / STEP), 678))
    for (let y = -420; y < 150 * ROW; y += 50) {
      const { first, end } = drawn(y)
      const onScreen = {
        first: Math.max(0, Math.floor((y - 36) / ROW)),
        end: Math.min(150, Math.ceil((y + 678 - 36) / ROW)),
      }
      expect(first, `at ${y}`).toBeLessThanOrEqual(onScreen.first)
      expect(end, `at ${y}`).toBeGreaterThanOrEqual(onScreen.end)
      expect(end - first, `at ${y}`).toBeLessThanOrEqual(15)
    }
  })

  it("are none of a shelf that is far away", () => {
    const far = rowsSeen(20_000, ROW, 5, seenAround(0, 678))
    expect(far).toEqual({ first: 0, end: 0 })
    const above = rowsSeen(36, ROW, 5, seenAround(100, 678))
    expect(above).toEqual({ first: 5, end: 5 })
  })

  it("are at first only those under the page's top", () => {
    expect(rowsSeen(36, ROW, 40, seenFirst(678))).toEqual({ first: 0, end: 3 })
    expect(rowsSeen(700, ROW, 40, seenFirst(678)).end).toBe(0)
  })
})

describe("rowTops", () => {
  it("puts each shelf's rows under its heading and the shelves above it", () => {
    const shelves = [
      { rows: 2, heading: undefined },
      // A name on two lines.
      { rows: 1, heading: 63 },
      { rows: 3, heading: 40 },
    ]
    expect(rowTops(shelves, ROW)).toEqual([
      36,
      36 + 2 * ROW + 28 + 63,
      36 + 2 * ROW + 28 + 63 + ROW + 28 + 40,
    ])
    expect(rowTops([], ROW)).toEqual([])
  })
})
