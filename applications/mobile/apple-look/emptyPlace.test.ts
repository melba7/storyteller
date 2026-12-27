// LOFI-FORK: where a page that has nothing says so (see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  capsuleColors,
  offTheFold,
  overTheKeyboard,
  underTheFold,
} from "./emptyPlace"
import { halvesOf } from "./foldRules"
import { SCREENS } from "./lookRules"
import { type Tone, coverTone } from "./tone"

const open = { width: 951, height: 669, left: 0, right: 84 }

describe("what an empty page says on a half folded phone", () => {
  it("stands in the left half, clear of the fold", () => {
    // From the window's edge to its strip: the words get the part to the fold at 475.5.
    expect(offTheFold(open, 867)).toBe(391.5)
    // A page with 36 at both sides ends at 831.
    expect(offTheFold(open, 795)).toBe(355.5)
  })

  it("stays in the middle of a half, of a sheet and of every other window", () => {
    const { left, right } = halvesOf(open, 475.5)
    expect(offTheFold(left, 475.5)).toBe(0)
    expect(offTheFold(right, 391.5)).toBe(0)
    // iOS moves a sheet off the fold by itself.
    expect(offTheFold(open, 651)).toBe(0)
    expect(
      offTheFold({ width: 466, height: 678, left: 0, right: 84 }, 382),
    ).toBe(0)
    expect(
      offTheFold({ width: 669, height: 951, left: 0, right: 0 }, 669),
    ).toBe(0)
  })
})

describe("what an empty page says on a phone that stands half folded", () => {
  const upright = { width: 669, height: 951, left: 0, right: 0 }

  it("stands under the fold, above the mini player and the tab bar", () => {
    // The page's room goes from 100 to 812 there: 336 of it begin under the fold at 475.5.
    expect(underTheFold(upright, 712)).toBe(336.5)
  })

  it("stands in the middle of a room that is under the fold already", () => {
    // The players and the reader give it only that half, down to the edge.
    expect(underTheFold(upright, 447)).toBeNull()
  })

  it("stays where it is in every other window", () => {
    const closed = { width: 466, height: 678, left: 0, right: 84 }
    const iphone = { width: 402, height: 874, left: 0, right: 0 }
    expect(underTheFold(open, 600)).toBeNull()
    expect(underTheFold(closed, 600)).toBeNull()
    expect(underTheFold(iphone, 700)).toBeNull()
  })
})

describe("what an empty page says while one types", () => {
  const closed = { width: 466, height: 678, left: 0, right: 84 }
  const upright = { width: 669, height: 951, left: 0, right: 0 }

  it("stands over the keyboard, which hid it with its button", () => {
    // The room ends 72 over the edge beside a strip, 139 where the tab bar lies. The keyboard's
    // heights are what iOS gave on each window.
    expect(overTheKeyboard(closed, 304, false)).toBe(232)
    expect(overTheKeyboard(open, 264, false)).toBe(192)
    expect(overTheKeyboard(upright, 350, false)).toBe(211)
  })

  it("stands over the fold on a phone that stands half folded, with the keyboard under it", () => {
    expect(overTheKeyboard(upright, 350, true)).toBe(336.5)
    // The room above it is the message's own, so it does not look for one under the fold.
    expect(underTheFold(upright, 951 - 100 - 139 - 336.5)).toBeNull()
    // Bent the other way the keyboard lies across the fold, as the page does.
    expect(overTheKeyboard(open, 264, true)).toBe(192)
  })

  it("stays where it is without a keyboard", () => {
    expect(overTheKeyboard(closed, 0, false)).toBe(0)
    expect(overTheKeyboard(upright, 0, true)).toBe(0)
  })
})

describe("the capsule of a page that has nothing", () => {
  const black = {
    kind: "theme",
    page: "#000000",
    pill: "#2c2c2e",
    pillInk: "#b57bff",
    accent: "#b57bff",
  } as Tone

  it("is quiet on the app's own pages, purple words on grey", () => {
    expect(capsuleColors(black)).toEqual({ fill: "#2c2c2e", ink: "#b57bff" })
  })

  it("has the groups' grey on a sheet, whose pills are too light for purple words", () => {
    const sheet = {
      ...black,
      page: "#1c1c1e",
      card: "#2c2c2e",
      pill: "#3a3a3c",
      pillInk: "#ffffff",
    }
    expect(capsuleColors(sheet)).toEqual({ fill: "#2c2c2e", ink: "#b57bff" })
  })

  it("is white on a page in a cover's colour, with words in that colour", () => {
    const green = coverTone([11, 49, 48])
    expect(capsuleColors(green)).toEqual({ fill: "#ffffff", ink: green.page })
  })

  it("has the ink of a player's page, which can be a light one", () => {
    const light = { ink: "#000000", top: "#f2e8d5" }
    expect(capsuleColors(black, light)).toEqual({
      fill: "#000000",
      ink: "#f2e8d5",
    })
  })
})

describe("the one pattern of empty and error pages", () => {
  const page = SCREENS.get(join("podcasts", "EmptyState.tsx"))!

  it("has a large quiet symbol, a title, a sentence and one capsule 48 high", () => {
    // Lucide draws in 43 of the 48 parts of its box, so a box of 54 has a symbol of 48.
    expect(page).toContain("const SYMBOL = 54")
    expect(page).toMatch(/variant="heading"[\s\S]*variant="second"/)
    expect(page).toContain("const WORDS_WIDTH = 300")
    // No single word on the last line of the sentence.
    expect(page).toContain('lineBreakStrategyIOS="push-out"')
    expect(page).toMatch(
      /<MainPill\b[^>]*colors=\{capsuleColors\(tone, colors\)\}/,
    )
    expect(page).not.toContain("SmallPill")
  })

  it("has a second way on as a plain word under the capsule", () => {
    expect(page).toMatch(/<MainPill\b[\s\S]*<WordButton\b/)
  })

  it("has no button to go back in the reader, whose bar has Back", () => {
    const reader = SCREENS.get(
      join("apple-look", "reader", "ReaderWaiting.tsx"),
    )!
    expect(reader).not.toMatch(/label: "(?:Go )?Back"/)
    expect(reader).toContain('label: "Go to Book"')
    expect(reader).toContain('label: "Go to Library"')
    expect(reader).toMatch(/<WayBack\b/)
  })

  it("is what the reader says too, in a room that scrolls when the words are very large", () => {
    const reader = SCREENS.get(
      join("apple-look", "reader", "ReaderWaiting.tsx"),
    )!
    expect(reader).toMatch(
      /<ScrollView\b[\s\S]*flexGrow: 1[\s\S]*<EmptyState\b/,
    )
    expect(reader).toContain("messageRoom(")
  })
})
