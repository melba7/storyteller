// LOFI-FORK: how large a book's covers are (see FORK.md).
import { describe, expect, it } from "vitest"

import { type Room, halvesOf, standingFold } from "@/apple-look/foldRules"
import { shelfTile } from "@/apple-look/tileRules"
import { pageFrame } from "@/modules/podcasts/pageFrame"

import {
  CARD,
  CARD_ROWS,
  cardCover,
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
  it("are 9, two lines of a title and the quiet line high, at every text size", () => {
    // Three lines of 20 at the text size of Mo's phone.
    expect(underCover(1.118)).toBeCloseTo(69, 0)
    expect(underCover(1)).toBeCloseTo(62.6, 1)
    // They stop growing where the words do.
    expect(underCover(3)).toBe(underCover(1.4))
  })

  it("have a line of 28 for a button over the title on Home's first shelf", () => {
    expect(underCover(1.118, true)).toBeCloseTo(9 + 28 + 2 + 40, 0)
  })
})

describe("the Continue card", () => {
  const at = (width: number, height: number, left = 0, right = 0): Room => ({
    width,
    height,
    left,
    right,
  })
  const CLOSED = at(466, 678, 0, 84)
  const OPEN = at(951, 669, 0, 84)
  const UPRIGHT = at(669, 951)
  const CLOSED_SIDE = at(678, 466, 84)
  const SPLIT_LEFT = at(470, 669, 84)
  const SMALL = at(375, 812)
  const IPHONE = at(402, 874)
  const IPHONE_SIDE = at(874, 402, 62, 62)
  const ALL = [
    CLOSED,
    OPEN,
    UPRIGHT,
    CLOSED_SIDE,
    SPLIT_LEFT,
    SMALL,
    IPHONE,
    IPHONE_SIDE,
  ]

  /** What the card has between its edges: on the open phone it stands in the left half. */
  const widthIn = (room: Room) =>
    pageFrame(standingFold(room) ? halvesOf(room, room.width / 2).left : room)
      .width

  it("has a cover as large as those of the shelves under it, in every position", () => {
    for (const room of ALL) {
      for (const bent of [false, true]) {
        const { width } = shelfTile("book", room, { bigWords: false, bent })
        expect(cardCover(room, bent)).toBe(width)
        expect(cardPlan(widthIn(room), width).cover).toBe(width)
      }
    }
    expect(cardCover(CLOSED, false)).toBeCloseTo(110, 0)
    expect(cardCover(OPEN, false)).toBeCloseTo(124.3, 0)
    // Half folded the covers of the shelves move clear of the fold.
    expect(cardCover(OPEN, true)).toBe(133)
    expect(cardCover(UPRIGHT, false)).toBeCloseTo(134.3, 0)
  })

  it("is as high as that cover and 16 over and under it", () => {
    const high = (room: Room) => cardHeight(cardCover(room, false))
    expect(high(CLOSED)).toBe(165 + 32)
    expect(high(OPEN)).toBe(187 + 32)
    expect(high(UPRIGHT)).toBe(202 + 32)
    // Two lines of the title, two of facts, 8 and the buttons, at the text size of Mo's phone.
    const words = (2 * 25.04 + 2 * 17.88) * 1.118 + 2 * 2 + 8 + 48
    for (const room of [CLOSED, OPEN, UPRIGHT, SPLIT_LEFT, SMALL, IPHONE]) {
      expect(high(room)).toBeGreaterThanOrEqual(words + 32)
    }
  })

  it("shows the square of an audiobook as high as that", () => {
    const { cover } = cardPlan(342, 110, { kind: "audio", buttons: 1 })
    expect(cover).toBe(165)
  })

  it("keeps both buttons inside, with a pill that its words fit in", () => {
    for (const room of ALL) {
      const card = widthIn(room)
      for (const bent of [false, true]) {
        const tile = cardCover(room, bent)
        for (const plan of [
          { kind: "text", buttons: 2 },
          { kind: "text", buttons: 1 },
          // A book that is only heard has one button.
          { kind: "audio", buttons: 1 },
        ] as const) {
          const { cover, pill } = cardPlan(card, tile, plan)
          const round = plan.buttons === 2 ? CARD.between + 48 : 0
          expect(pill).toBeGreaterThanOrEqual(131)
          // As wide as a page's main pill, and no wider.
          expect(pill).toBeLessThanOrEqual(204)
          expect(
            2 * CARD.padding + cover + CARD.gap + pill + round,
          ).toBeLessThanOrEqual(card + 0.01)
        }
      }
    }
  })
})

describe("the books beside the card on the open phone", () => {
  it("are three rows of one height, as high together as the card", () => {
    const { cover, gap } = CARD_ROWS
    const row = coverHeight(cover, "text")
    // Two lines of the title and one under them, at the text size of Mo's phone.
    expect(row).toBeGreaterThanOrEqual((2 * 17.88 + 19.67) * 1.118 + 2)
    const open: Room = { width: 951, height: 669, left: 0, right: 84 }
    for (const bent of [false, true]) {
      expect(3 * row + 2 * gap).toBeLessThanOrEqual(
        cardHeight(cardCover(open, bent)),
      )
    }
  })
})
