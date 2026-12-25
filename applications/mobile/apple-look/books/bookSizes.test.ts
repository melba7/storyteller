// LOFI-FORK: how large a book's covers are (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  CARD,
  cardCover,
  cardHeight,
  coverHeight,
  coverKind,
  rowOfCovers,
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

describe("the Continue card", () => {
  it("has a cover that grows with the card, and is as high as that cover", () => {
    expect(cardCover(342)).toBe(99)
    expect(cardCover(403)).toBe(117)
    expect(cardCover(800)).toBe(120)
    expect(cardCover(250)).toBe(88)
    expect(cardHeight(342)).toBe(2 * CARD.padding + 149)
  })
})
