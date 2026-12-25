import { describe, expect, it } from "vitest"

import {
  STRIP,
  WIDE_SIDE,
  besideStrip,
  halfFolded,
  halvesOf,
  lyingFold,
  sideOf,
  standingFold,
} from "./foldRules"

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

describe("a page's sides", () => {
  it.each([
    ["a small iPhone", 390, 844, 16],
    ["a big iPhone", 440, 956, 20],
    ["the closed Duo", 466, 678, 20],
    ["the open Duo", 951, 669, WIDE_SIDE],
    ["the open Duo held upright", 669, 951, 20],
    ["one half of Split View", 470, 669, 20],
  ])("are for %s what Apple Podcasts keeps free", (_, width, height, side) => {
    expect(sideOf({ width, height, left: 0, right: 0 })).toBe(side)
  })

  it("are the open phone's in each of its halves", () => {
    const { left, right } = halvesOf(OPEN, 475.5)
    expect(sideOf(left)).toBe(WIDE_SIDE)
    expect(sideOf(right)).toBe(WIDE_SIDE)
  })
})

describe("the strip", () => {
  it("counts at the left in the left half of Split View, where iOS tells no safe area", () => {
    expect(besideStrip({ left: 0, right: 0 }, "leading")).toEqual({
      left: STRIP,
      right: 0,
    })
  })

  it("counts once where the safe area has it", () => {
    // The closed phone on its side, with the camera at the left.
    expect(besideStrip({ left: 84, right: 0 }, "leading").left).toBe(84)
    expect(besideStrip({ left: 0, right: 84 }, "trailing")).toEqual({
      left: 0,
      right: 84,
    })
  })

  it("is not kept free at the right while a page has its bars on top there", () => {
    // The reader on the open phone: the edge is still "trailing", and nothing stands in it.
    expect(besideStrip({ left: 0, right: 0 }, "trailing").right).toBe(0)
  })
})

describe("the half folded phone", () => {
  it("is one between 30 and 165 degrees", () => {
    expect(halfFolded(180, false)).toBe(false)
    expect(halfFolded(130, false)).toBe(true)
    expect(halfFolded(90, false)).toBe(true)
    expect(halfFolded(20, false)).toBe(false)
    expect(halfFolded(null, true)).toBe(false)
  })

  it("does not change its mind when the hand trembles", () => {
    expect(halfFolded(164, false)).toBe(false)
    expect(halfFolded(161, false)).toBe(true)
    expect(halfFolded(166, true)).toBe(true)
    expect(halfFolded(169, true)).toBe(false)
  })
})
