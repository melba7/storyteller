import { describe, expect, it } from "vitest"

import { pageFrame } from "@/modules/podcasts/pageFrame"

import { type Room, halvesOf, standingFold } from "./foldRules"
import { contentsPages } from "./reader/contentsPages"
import { CHOICE, partsByWords } from "./segmentParts"

const words = contentsPages("readaloud").map(({ label }) => label)

describe("a row of words that share its room", () => {
  it("is filled from its start to its end", () => {
    const parts = partsByWords(words)
    expect(parts[0]!.left).toBe(0)
    parts.slice(1).forEach((part, i) => {
      expect(part.left).toBeCloseTo(parts[i]!.left + parts[i]!.width)
    })
    const last = parts.at(-1)!
    expect(last.left + last.width).toBeCloseTo(100)
  })

  it("has room for the contents' four words beside the clock of a closed iPhone Duo", () => {
    // How wide iOS draws them on Mo's phone, in Bold Text and one step larger.
    const drawn: Record<string, number> = {
      Chapters: 66,
      Bookmarks: 82,
      Highlights: 74,
      Search: 53,
    }
    // The sheet less its sides, the strip and the capsule's own edge.
    const room = 466 - 2 * 32 - 84 - 2 * CHOICE.inset
    partsByWords(words).forEach(({ width }, i) => {
      expect((width / 100) * room, words[i]).toBeGreaterThan(
        drawn[words[i]!]! + 6,
      )
    })
  })
})

describe("a choice between a few words", () => {
  const OPEN: Room = { width: 951, height: 669, left: 0, right: 84 }
  const wide = (room: Room) => Math.min(pageFrame(room).width, CHOICE.most)

  it("is as high as a finger needs, with the chosen part 4 inside it", () => {
    expect(CHOICE).toMatchObject({ height: 44, inset: 4 })
  })

  it("is as wide as the page, and at most 403.5", () => {
    expect(wide({ width: 466, height: 678, left: 0, right: 84 })).toBe(342)
    expect(wide({ width: 402, height: 874, left: 0, right: 0 })).toBe(370)
    expect(wide({ width: 669, height: 951, left: 0, right: 0 })).toBe(403.5)
    expect(wide({ width: 678, height: 466, left: 0, right: 84 })).toBe(403.5)
  })

  it("ends on one line with what stands under it in the left half of the open phone", () => {
    const fold = standingFold(OPEN)!
    const { left } = halvesOf(OPEN, fold)
    expect(wide(left)).toBe(pageFrame(left).width)
    // It is the same over one page of the whole width, and clear of the fold.
    expect(wide(OPEN)).toBe(wide(left))
    expect(pageFrame(OPEN).left + wide(OPEN)).toBeLessThan(fold - 16)
  })
})
