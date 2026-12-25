// LOFI-FORK: the podcasts section's arrange rules (see FORK.md).
import { describe, expect, it } from "vitest"

import { dropPlace, moveShow } from "./arrange"

describe("moveShow", () => {
  const ids = ["a", "b", "c", "d"]

  it("moves a show down and up", () => {
    expect(moveShow(ids, 0, 2)).toEqual(["b", "c", "a", "d"])
    expect(moveShow(ids, 3, 1)).toEqual(["a", "d", "b", "c"])
  })
  it("returns a copy when nothing moves", () => {
    const same = moveShow(ids, 1, 1)
    expect(same).toEqual(ids)
    expect(same).not.toBe(ids)
  })
  it("clamps indexes that are out of range", () => {
    expect(moveShow(ids, 0, 99)).toEqual(["b", "c", "d", "a"])
    expect(moveShow(ids, 3, -5)).toEqual(["d", "a", "b", "c"])
    expect(moveShow(ids, 99, 0)).toEqual(["d", "a", "b", "c"])
    expect(moveShow(ids, -4, 1)).toEqual(["b", "a", "c", "d"])
  })
  it("handles an empty list", () => {
    expect(moveShow([], 0, 1)).toEqual([])
  })
})

describe("dropPlace", () => {
  const same = [60, 60, 60, 60, 60]
  const place = (start: number, translation: number, heights = same) =>
    dropPlace(start, translation, heights).index

  it("stays put for a small drag and moves by whole rows", () => {
    expect(place(2, 10)).toBe(2)
    expect(place(2, 40)).toBe(3)
    expect(place(2, -100)).toBe(0)
  })
  it("stays inside the list", () => {
    expect(place(1, 9999)).toBe(4)
    expect(place(1, -9999)).toBe(0)
    expect(place(0, 0, [])).toBe(0)
  })

  it("goes past a row after half of that row's own height", () => {
    // A title on one line, two, one, two.
    const mixed = [56, 79, 56, 79]
    expect(place(0, 39, mixed)).toBe(0)
    expect(place(0, 40, mixed)).toBe(1)
    expect(place(0, 79 + 27, mixed)).toBe(1)
    expect(place(0, 79 + 29, mixed)).toBe(2)
    expect(place(3, -27, mixed)).toBe(3)
    expect(place(3, -29, mixed)).toBe(2)
    expect(place(3, -(56 + 40), mixed)).toBe(1)
  })
  it("says how far its new place is, so that the row stays under the finger", () => {
    const mixed = [56, 79, 56, 79]
    // The rows it went past move into its place, each with its own height.
    expect(dropPlace(0, 120, mixed)).toEqual({ index: 2, moved: 79 + 56 })
    expect(dropPlace(3, -100, mixed)).toEqual({ index: 1, moved: -(56 + 79) })
    expect(dropPlace(1, 5, mixed)).toEqual({ index: 1, moved: 0 })
  })
})
