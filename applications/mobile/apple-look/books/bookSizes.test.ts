// LOFI-FORK: how large a book's covers are (see FORK.md).
import { describe, expect, it } from "vitest"

import { coverHeight, coverKind, rowOfCovers } from "./bookSizes"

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
