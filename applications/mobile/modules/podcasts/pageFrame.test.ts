// LOFI-FORK: the podcasts section's page sizes (see FORK.md).
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { halvesOf } from "@/apple-look/foldRules"
import { PLUS_FROM } from "@/apple-look/pageSides"

import {
  chunkRows,
  gridColumns,
  pageFrame,
  restingBar,
  shelfFrame,
} from "./pageFrame"

const room = (width: number, height: number, left = 0, right = 0) => ({
  width,
  height,
  left,
  right,
})

/** The open Duo, with its strip at the right. */
const OPEN = room(951, 669, 0, 84)

describe("pageFrame", () => {
  // Apple Podcasts on the same phones: content from x to x, and how wide it is.
  it.each([
    ["the closed Duo", room(466, 678, 0, 84), 20, 362, 342, 12],
    ["the open Duo", OPEN, 36, 831, 795, 16],
    ["the open Duo held upright", room(669, 951), 20, 649, 629, 12],
    ["a big iPhone", room(430, 932), 20, 410, 390, 12],
    ["a small iPhone", room(390, 844), 16, 374, 358, 12],
    ["the closed Duo on its side", room(678, 466, 84), 104, 658, 554, 12],
    ["the left half of Split View", room(470, 669, 84), 104, 450, 346, 12],
    ["the right half of Split View", room(470, 669, 0, 84), 20, 366, 346, 12],
  ])(
    "has the content of %s where Apple has it",
    (_, at, from, to, width, gap) => {
      const frame = pageFrame(at)
      expect(frame.left).toBe(from)
      expect(at.width - frame.right).toBe(to)
      expect(frame.width).toBe(width)
      expect(frame.gap).toBe(gap)
    },
  )

  it("has two halves on the open Duo that meet at the fold", () => {
    const halves = halvesOf(OPEN, 475.5)
    expect(pageFrame(halves.left)).toMatchObject({
      left: 36,
      right: 36,
      width: 403.5,
    })
    // The list is as wide as the window, and its content stands in the right half.
    expect(pageFrame(halves.right)).toMatchObject({
      left: 511.5,
      right: 120,
      width: 319.5,
    })
  })

  it("never returns less than 1 pt of width", () => {
    expect(pageFrame(room(40, 800, 100, 100)).width).toBe(1)
  })

  it("starts 20 pt from the side where iOS puts the large title there", () => {
    expect(pageFrame(room(PLUS_FROM - 1, 800)).left).toBe(16)
    expect(pageFrame(room(PLUS_FROM, 800)).left).toBe(20)
  })
})

describe("shelfFrame", () => {
  it("runs from edge to edge, and its tiles rest where the page's text begins and ends", () => {
    for (const at of [room(402, 874), room(466, 678, 0, 84), OPEN]) {
      const { left, right } = pageFrame(at)
      expect(shelfFrame(at)).toMatchObject({
        outside: { marginLeft: 0, marginRight: 0 },
        inside: { paddingLeft: left, paddingRight: right },
      })
    }
  })

  it("begins at the fold in the right half, not under the left one", () => {
    const { right } = halvesOf(OPEN, 475.5)
    expect(shelfFrame(right)).toMatchObject({
      outside: { marginLeft: 475.5, marginRight: 0 },
      inside: { paddingLeft: 36, paddingRight: 120 },
    })
  })
})

describe("the classes that follow the same rule", () => {
  const root = join(__dirname, "../..")

  it("change at the same width", () => {
    const css = readFileSync(join(root, "podcasts/themes.css"), "utf8")
    expect(css).toContain(`--breakpoint-plus: ${PLUS_FROM}px;`)
  })

  it("come in pairs: a page's side is 16 pt, and 20 on a big iPhone", () => {
    const files = readdirSync(join(root, "podcasts")).filter((name) =>
      name.endsWith(".tsx"),
    )
    const single = files.flatMap((name) =>
      readFileSync(join(root, "podcasts", name), "utf8")
        .split("\n")
        .filter((line) => /\bpx-safe-or-4\b(?! plus:px-safe-or-5\b)/.test(line))
        .map((line) => `${name}: ${line.trim()}`),
    )
    expect(single).toEqual([])
  })
})

describe("restingBar", () => {
  const whole = { height: 82, width: 466 }

  it("stays the same object while nothing changes", () => {
    expect(restingBar(whole, { height: 82, width: 466 }, false)).toBe(whole)
  })

  it("follows the bar while the page rests at its top", () => {
    const first = { height: 44, width: 466 }
    expect(restingBar(first, whole, false)).toEqual(whole)
  })

  it("does not follow a bar that slides away while the list is scrolled", () => {
    expect(restingBar(whole, { height: 24, width: 466 }, true)).toBe(whole)
  })

  it("takes the new height when the phone is turned or folded", () => {
    const open = { height: 106, width: 669 }
    expect(restingBar(whole, open, true)).toEqual(open)
  })
})

describe("gridColumns", () => {
  it("keeps the base count below 600 pt", () => {
    expect(gridColumns(2, 390)).toBe(2)
    expect(gridColumns(3, 599)).toBe(3)
    expect(gridColumns(4, 430)).toBe(4)
    expect(gridColumns(1, 1024)).toBe(1)
  })

  it("doubles it from 600 pt", () => {
    expect(gridColumns(2, 600)).toBe(4)
    expect(gridColumns(3, 852)).toBe(6)
    expect(gridColumns(4, 1024)).toBe(8)
  })
})

describe("chunkRows", () => {
  it("splits a list into rows of n, the last one may be shorter", () => {
    expect(chunkRows([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
    expect(chunkRows([], 3)).toEqual([])
  })

  it("treats a count below 1 as 1", () => {
    expect(chunkRows([1, 2], 0)).toEqual([[1], [2]])
  })
})
