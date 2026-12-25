import { describe, expect, it } from "vitest"

import { listStart } from "@/apple-look/player/listStart"

/** Rows of 52, one of them with a title on two lines. */
const ROWS = new Map([
  [0, { y: 0, height: 52 }],
  [1, { y: 52, height: 71 }],
  [2, { y: 123, height: 52 }],
  [3, { y: 175, height: 52 }],
])

describe("where a list of chapters begins", () => {
  it("begins at its top while the one that plays is in sight from there", () => {
    expect(listStart(ROWS, 0, 175)).toBe(0)
    expect(listStart(ROWS, 1, 175)).toBe(0)
    expect(listStart(ROWS, 2, 175)).toBe(0)
  })

  it("begins further down with the whole one before it, never with a cut one", () => {
    expect(listStart(ROWS, 3, 175)).toBe(123)
    expect(listStart(ROWS, 2, 120)).toBe(52)
  })

  it("waits until both are measured", () => {
    expect(listStart(new Map(), 3, 175)).toBeNull()
    expect(listStart(new Map([[3, { y: 175, height: 52 }]]), 3, 175)).toBeNull()
    // One in sight from the top needs no other.
    expect(listStart(new Map([[1, { y: 52, height: 71 }]]), 1, 175)).toBe(0)
  })

  it("stays at the top while none plays", () => {
    expect(listStart(ROWS, -1, 175)).toBeNull()
  })
})
