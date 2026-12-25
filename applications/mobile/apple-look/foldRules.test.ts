import { describe, expect, it } from "vitest"

import { halvesOf, lyingFold, standingFold } from "./foldRules"

const OPEN = { width: 951, height: 669, left: 0, right: 84 }

describe("the fold", () => {
  it("stands in the middle of the open phone", () => {
    expect(standingFold(OPEN)).toBe(475.5)
    expect(lyingFold(OPEN)).toBeNull()
  })

  it("lies across the open phone that is held upright", () => {
    const upright = { width: 669, height: 951 }
    expect(standingFold(upright)).toBeNull()
    expect(lyingFold(upright)).toBe(475.5)
  })

  it.each([
    ["the closed Duo", 466, 678],
    ["the closed Duo on its side", 678, 466],
    ["one half of Split View", 470, 669],
    ["an iPhone", 440, 956],
    ["an iPhone on its side", 956, 440],
  ])("is not in the window of %s", (_, width, height) => {
    expect(standingFold({ width, height })).toBeNull()
    expect(lyingFold({ width, height })).toBeNull()
  })
})

describe("the two halves", () => {
  it("meet at the fold, and the strip stays with the half it stands in", () => {
    const { left, right } = halvesOf(OPEN, 475.5)
    expect(left).toMatchObject({ width: 475.5, left: 0, right: 0 })
    expect(right).toMatchObject({ width: 951, left: 475.5, right: 84 })
  })

  it("are mirrored when the strip is at the left", () => {
    const { left, right } = halvesOf({ ...OPEN, left: 84, right: 0 }, 475.5)
    expect(left).toMatchObject({ width: 475.5, left: 84, right: 0 })
    expect(right).toMatchObject({ width: 951, left: 475.5, right: 0 })
  })
})
