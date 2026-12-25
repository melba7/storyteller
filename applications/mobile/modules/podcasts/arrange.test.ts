// LOFI-FORK: the podcasts section's arrange rules (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  type DragStart,
  dropInto,
  dropPlace,
  moveShow,
  offsetsAt,
  placeAt,
  rowShifts,
  sameOrder,
} from "./arrange"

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

  it("stays put for a small drag and moves by whole rows", () => {
    expect(dropPlace(2, 10, same)).toBe(2)
    expect(dropPlace(2, 40, same)).toBe(3)
    expect(dropPlace(2, -100, same)).toBe(0)
  })
  it("stays inside the list", () => {
    expect(dropPlace(1, 9999, same)).toBe(4)
    expect(dropPlace(1, -9999, same)).toBe(0)
    expect(dropPlace(0, 0, [])).toBe(0)
  })

  it("goes past a row after half of that row's own height", () => {
    // A title on one line, two, one, two.
    const mixed = [56, 79, 56, 79]
    expect(dropPlace(0, 39, mixed)).toBe(0)
    expect(dropPlace(0, 40, mixed)).toBe(1)
    expect(dropPlace(0, 79 + 27, mixed)).toBe(1)
    expect(dropPlace(0, 79 + 29, mixed)).toBe(2)
    expect(dropPlace(3, -27, mixed)).toBe(3)
    expect(dropPlace(3, -29, mixed)).toBe(2)
    expect(dropPlace(3, -(56 + 40), mixed)).toBe(1)
  })
})

describe("rowShifts", () => {
  const mixed = [56, 79, 56, 79]

  it("lets the rows that were passed give way by the height of the taken one", () => {
    expect(rowShifts(0, 2, mixed)).toEqual([79 + 56, -56, -56, 0])
    expect(rowShifts(3, 1, mixed)).toEqual([0, 79, 79, -(56 + 79)])
  })
  it("moves nothing while the row is over its own place", () => {
    expect(rowShifts(1, 1, mixed)).toEqual([0, 0, 0, 0])
    expect(rowShifts(0, 0, [])).toEqual([])
  })
  it("puts every row where the new order has it", () => {
    const tops = (heights: number[]) =>
      heights.map((_, i) => heights.slice(0, i).reduce((a, b) => a + b, 0))
    const names = ["a", "b", "c", "d"]
    const high = (id: string) => mixed[names.indexOf(id)] as number
    for (const from of [0, 1, 2, 3]) {
      for (const to of [0, 1, 2, 3]) {
        const order = moveShow(names, from, to)
        const wanted = tops(order.map(high))
        const shifts = rowShifts(from, to, mixed)
        names.forEach((id, i) => {
          const top = (tops(mixed)[i] as number) + (shifts[i] as number)
          expect(top, `${id}, ${from} to ${to}`).toBe(wanted[order.indexOf(id)])
        })
      }
    }
  })
})

describe("a drag of a list that was arranged before", () => {
  // "b" was dragged down past "a" once: both keep the offset they had then.
  const start: DragStart = {
    turn: 1,
    from: 1,
    ids: ["a", "b", "c"],
    heights: [79, 56, 79],
    rests: [-56, 79, 0],
  }

  it("counts from where the row stood", () => {
    expect(placeAt(start, 79)).toBe(1)
    expect(placeAt(start, 79 + 39)).toBe(1)
    expect(placeAt(start, 79 + 40)).toBe(2)
    expect(placeAt(start, 79 - 40)).toBe(0)
  })
  it("adds what gives way to what each row has", () => {
    expect(offsetsAt(start, 1)).toEqual({ a: -56, b: 79, c: 0 })
    expect(offsetsAt(start, 2)).toEqual({ a: -56, b: 79 + 79, c: -56 })
    expect(offsetsAt(start, 0)).toEqual({ a: 0, b: 0, c: 0 })
  })
})

describe("dropInto", () => {
  const dropped = ["b", "c", "a", "d"]

  it("is the dropped order when the list is the same", () => {
    expect(dropInto(["a", "b", "c", "d"], dropped, "a")).toEqual(dropped)
    expect(dropInto(["a", "b"], ["b", "a"], "b")).toEqual(["b", "a"])
  })
  it("keeps a row that came while the finger was down", () => {
    expect(dropInto(["n", "a", "b", "c", "d"], dropped, "a")).toEqual([
      "n",
      "b",
      "c",
      "a",
      "d",
    ])
    // Dropped at the top: over the row that was the first one then.
    expect(dropInto(["n", "a", "b"], ["b", "a"], "b")).toEqual(["n", "b", "a"])
  })
  it("leaves away a row that left, also the one under the finger", () => {
    expect(dropInto(["a", "b", "d"], dropped, "a")).toEqual(["b", "a", "d"])
    expect(dropInto(["b", "c", "d"], dropped, "a")).toEqual(["b", "c", "d"])
    expect(dropInto(["a"], dropped, "a")).toEqual(["a"])
  })
})

describe("sameOrder", () => {
  it("compares what the lists name, not the lists", () => {
    expect(sameOrder(["a", "b"], ["a", "b"])).toBe(true)
    expect(sameOrder(["a", "b"], ["b", "a"])).toBe(false)
    expect(sameOrder(["a", "b"], ["a"])).toBe(false)
    expect(sameOrder([], [])).toBe(true)
  })
})
