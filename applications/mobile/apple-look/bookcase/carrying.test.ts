// LOFI-FORK: what a finger that carries something over the bookcase does to it (see docs/PLAN.md
// BS3, FORK.md).
import { describe, expect, it } from "vitest"

import { EDGE, FASTEST, aimAt, edgeSpeed } from "./carrying"
import { placeOnRows } from "./shelfRows"

describe("edgeSpeed", () => {
  it("runs faster the nearer the finger is to the window's top or bottom", () => {
    expect(edgeSpeed(400, 678)).toBe(0)
    expect(edgeSpeed(EDGE, 678)).toBe(0)
    expect(edgeSpeed(678 - EDGE / 2, 678)).toBeCloseTo(FASTEST / 2)
    expect(edgeSpeed(678, 678)).toBe(FASTEST)
    expect(edgeSpeed(0, 678)).toBe(-FASTEST)
  })
})

describe("aimAt", () => {
  const five = placeOnRows([65, 65, 65, 65, 65], 300)
  const shelves = [
    { id: "reading", top: 40, placed: five },
    { id: "to-read", top: 400, placed: [] },
    { id: "read", top: 600, placed: five },
  ]

  it("finds the shelf and the place in its row under the finger", () => {
    expect(aimAt(shelves, 90, 60, 138)).toEqual({ shelf: "reading", index: 1 })
    expect(aimAt(shelves, 20, 190, 138)).toEqual({ shelf: "reading", index: 4 })
    expect(aimAt(shelves, 90, 610, 138)).toEqual({ shelf: "read", index: 1 })
  })

  it("means an empty shelf from a little over its heading on", () => {
    expect(aimAt(shelves, 90, 350, 138)?.shelf).toBe("reading")
    expect(aimAt(shelves, 90, 360, 138)).toEqual({ shelf: "to-read", index: 0 })
  })

  it("keeps to the first shelf above it, and to the last one under it", () => {
    expect(aimAt(shelves, 90, -500, 138)).toEqual({
      shelf: "reading",
      index: 1,
    })
    expect(aimAt(shelves, 90, 5000, 138)).toEqual({ shelf: "read", index: 5 })
    expect(aimAt([], 90, 0, 138)).toBeNull()
  })
})
