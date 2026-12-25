// LOFI-FORK: tests for the place in a grid of books when its columns change (see FORK.md).
import { describe, expect, it } from "vitest"

import { bookToKeep, scrollWithHeader } from "./gridPlace"

const ROW = 260
const HEADER = 30
const HEIGHT = 670

/** The scroll that puts the middle of row `row` in the middle of the window. */
const centred = (row: number) => HEADER + (row + 0.5) * ROW - HEIGHT / 2

/** 71 books in rows of `columns`, scrolled to `scroll` points. */
const keep = (columns: number, scroll: number, kept = 0) =>
  bookToKeep(kept, {
    columns,
    count: 71,
    header: HEADER,
    height: HEIGHT,
    scroll,
    positionAt: (index) => Math.floor(index / columns) * ROW,
  })

describe("the book that a grid keeps in the middle when its columns change", () => {
  it("is the first of the row in the middle of the window", () => {
    expect(keep(2, centred(8))).toBe(16)
    expect(keep(2, centred(8) + 129)).toBe(16)
    expect(keep(2, centred(8) + 131)).toBe(18)
    expect(keep(2, centred(8) - 131)).toBe(14)
  })

  it("does not go up the list as an iPhone Duo opens and closes", () => {
    // Book 16 stands in the row that book 15 starts.
    expect(keep(5, centred(3), 16)).toBe(16)
    expect(keep(2, centred(8), 16)).toBe(16)
  })

  it("goes by where the list was scrolled to since", () => {
    expect(keep(5, centred(8), 16)).toBe(40)
    expect(keep(5, centred(2), 16)).toBe(10)
  })

  it("is the first of all at the top of the page", () => {
    expect(keep(5, -97, 3)).toBe(0)
    expect(keep(5, 0, 3)).toBe(0)
  })

  it("is in the last row at the end of the list", () => {
    expect(keep(5, 99_999)).toBe(70)
  })
})

describe("a grid under something that gets another height", () => {
  it("moves with it, so that the books in sight stay where they are", () => {
    // Library's links take one row more while the phone is half folded, and one fewer after that.
    expect(scrollWithHeader(1500, 361, 427)).toBe(1566)
    expect(scrollWithHeader(1566, 427, 361)).toBe(1500)
  })

  it("stays where it is while one sees what stands over it", () => {
    expect(scrollWithHeader(-82, 361, 427)).toBeNull()
    expect(scrollWithHeader(200, 361, 427)).toBeNull()
  })

  it("does nothing when it is measured for the first time, or again", () => {
    expect(scrollWithHeader(0, 0, 361)).toBeNull()
    expect(scrollWithHeader(1500, 361, 361.3)).toBeNull()
  })
})
