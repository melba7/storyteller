// LOFI-FORK: how large a book's covers are (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  BEFORE_BUTTONS,
  CARD,
  CARD_ROWS,
  cardHeight,
  cardPlan,
  coverHeight,
  coverKind,
  rowOfCovers,
  underCover,
} from "./bookSizes"

type Book = Parameters<typeof coverKind>[0]

const text = { ebook: {}, readaloud: null } as unknown as Book
const readaloud = { ebook: null, readaloud: {} } as unknown as Book
const audio = { ebook: null, readaloud: null } as unknown as Book

describe("a book's cover", () => {
  it("is a book's where there is a text, and a square where there is only sound", () => {
    expect(coverKind(text)).toBe("text")
    expect(coverKind(readaloud)).toBe("text")
    expect(coverKind(audio)).toBe("audio")
    expect(coverHeight(108, "text")).toBe(162)
    expect(coverHeight(108, "audio")).toBe(108)
  })

  it("stands on one line with the others of its row", () => {
    expect(rowOfCovers([audio, text, audio], 108)).toBe(162)
    expect(rowOfCovers([audio, audio], 108)).toBe(108)
    expect(rowOfCovers([], 108)).toBe(108)
  })
})

describe("the words under a cover", () => {
  it("are 9 and two single lines high, at every text size", () => {
    // Two lines of 20 at the text size of Mo's phone.
    expect(underCover(1.118)).toBeCloseTo(49, 0)
    expect(underCover(1)).toBeCloseTo(44.8, 1)
    // They stop growing where the words do.
    expect(underCover(3)).toBe(underCover(1.4))
  })
})

describe("the Continue card", () => {
  // A small iPhone, the closed Duo, an iPhone, half of the open Duo.
  const NARROW = [343, 342, 370, 403]
  // The closed Duo on its side, the open one upright, an iPhone on its side, the open Duo.
  const WIDE = [554, 629, 711, 795]

  /** What stands beside each other in the row with the buttons, and all that lies around it. */
  function used(room: number, kind: "text" | "audio", buttons: 1 | 2) {
    const { cover, pill, inLine } = cardPlan(room, { kind, buttons })
    const row = pill + (buttons === 2 ? 10 + 48 : 0)
    const words = inLine ? BEFORE_BUTTONS + 150 : 0
    return 2 * CARD.padding + cover + CARD.gap + words + row
  }

  it("keeps both buttons inside, up to its edge on a narrow card", () => {
    for (const room of NARROW) {
      expect(used(room, "text", 2)).toBeCloseTo(room)
      expect(used(room, "text", 1)).toBeCloseTo(room)
      // A book that is only heard has a square cover and one button.
      expect(used(room, "audio", 1)).toBeCloseTo(room)
    }
    for (const room of WIDE) {
      expect(used(room, "text", 2)).toBeLessThanOrEqual(room)
      expect(used(room, "audio", 1)).toBeLessThanOrEqual(room)
    }
  })

  it("has a pill that its words fit in", () => {
    for (const room of [...NARROW, ...WIDE]) {
      expect(cardPlan(room).pill).toBeGreaterThanOrEqual(132)
      expect(
        cardPlan(room, { kind: "audio", buttons: 1 }).pill,
      ).toBeGreaterThanOrEqual(132)
    }
  })

  it("is as high as its cover and the same space over and under it", () => {
    // Two lines of the title, two of facts and the buttons are 152 high on Mo's phone.
    expect(cardHeight(342)).toBe(2 * CARD.padding + 153)
    expect(cardHeight(403)).toBe(2 * CARD.padding + 180)
    expect(cardPlan(403).cover).toBe(120)
    expect(cardPlan(403, { kind: "audio" }).cover).toBe(180)
  })

  it("is one low line where it is wide, lower still in a low window", () => {
    expect(cardPlan(403).inLine).toBe(false)
    expect(cardPlan(554).inLine).toBe(true)
    expect(cardHeight(629)).toBe(164)
    expect(cardHeight(554, true)).toBe(140)
  })
})

describe("the books beside the card on the open phone", () => {
  it("are three rows of one height, as high together as the card", () => {
    const { cover, gap } = CARD_ROWS
    const row = coverHeight(cover, "text")
    // Two lines of the title and one under them, at the text size of Mo's phone.
    expect(row).toBeGreaterThanOrEqual((2 * 17.88 + 19.67) * 1.118 + 2)
    expect(3 * row + 2 * gap).toBeLessThanOrEqual(cardHeight(403.5) + 6)
  })
})
