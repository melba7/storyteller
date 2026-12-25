import { describe, expect, it } from "vitest"

import { contentsPages } from "./reader/contentsPages"
import { partsByWords } from "./segmentParts"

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
    const room = 466 - 2 * 32 - 84 - 2 * 3
    partsByWords(words).forEach(({ width }, i) => {
      expect((width / 100) * room, words[i]).toBeGreaterThan(
        drawn[words[i]!]! + 6,
      )
    })
  })
})
