// LOFI-FORK: where a page that has nothing says so (see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { offTheFold, underTheFold } from "./emptyPlace"
import { halvesOf } from "./foldRules"
import { SCREENS } from "./lookRules"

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
  it("stands under the fold, above the mini player and the tab bar", () => {
    const upright = { width: 669, height: 951, left: 0, right: 0 }
    // The page's room ends at 812 there, so 336 above that begin under the fold at 475.5.
    expect(underTheFold(upright)).toBe(336.5)
  })

  it("stays where it is in every other window", () => {
    expect(underTheFold(open)).toBeNull()
    expect(
      underTheFold({ width: 466, height: 678, left: 0, right: 84 }),
    ).toBeNull()
    expect(
      underTheFold({ width: 402, height: 874, left: 0, right: 0 }),
    ).toBeNull()
  })
})

describe("the one pattern of empty and error pages", () => {
  const page = SCREENS.get(join("podcasts", "EmptyState.tsx"))!

  it("has a large quiet symbol, a title, a sentence and one capsule 48 high", () => {
    // Lucide draws in 43 of the 48 parts of its box, so a box of 54 has a symbol of 48.
    expect(page).toContain("const SYMBOL = 54")
    expect(page).toMatch(/variant="heading"[\s\S]*variant="second"/)
    expect(page).toContain("const WORDS_WIDTH = 300")
    expect(page).toMatch(/<MainPill\b/)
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
