// LOFI-FORK: tests for when a small copy of a cover is enough (see FORK.md).
import { describe, expect, it } from "vitest"

import { copyFills } from "./coverCopy"

const square = { width: 170, height: 170 }
const page = { width: 120, height: 180 }

describe("a cover's copy fills its place", () => {
  it("when the picture has the shape of the place", () => {
    expect(copyFills({ width: 510, height: 510 }, square)).toBe(true)
    expect(copyFills({ width: 360, height: 540 }, page)).toBe(true)
  })

  it("when it is only a little wider or narrower, as book covers are", () => {
    expect(copyFills({ width: 338, height: 540 }, page)).toBe(true)
    expect(copyFills({ width: 360, height: 510 }, page)).toBe(true)
  })

  it("not when it is a wide picture in a square, or a page in one", () => {
    expect(copyFills({ width: 510, height: 287 }, square)).toBe(false)
    expect(copyFills({ width: 340, height: 510 }, square)).toBe(false)
  })

  it("while the size of either is not known", () => {
    expect(
      copyFills({ width: 510, height: 287 }, { width: 0, height: 0 }),
    ).toBe(true)
    expect(copyFills({ width: 0, height: 0 }, square)).toBe(true)
  })
})
