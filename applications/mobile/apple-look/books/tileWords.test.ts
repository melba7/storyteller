// LOFI-FORK: the one quiet line under a book's title (see FORK.md).
import { describe, expect, it } from "vitest"

import { tileWords, timeLeft } from "./tileWords"

type Book = Parameters<typeof tileWords>[0]

function book(more: object = {}): Book {
  return {
    status: { name: "To read" },
    authors: [{ name: "Ada North" }],
    ebook: null,
    audiobook: null,
    readaloud: null,
    ...more,
  } as unknown as Book
}

describe("tileWords", () => {
  it("names the author of a book that is not begun", () => {
    expect(tileWords(book(), null)).toEqual({ text: "Ada North" })
    expect(tileWords(book({ authors: [] }), null)).toEqual({ text: "" })
  })

  it("says what is left of a book that is begun, in whole hours or in minutes", () => {
    expect(tileWords(book(), { fraction: 0.35, left: 43_000 }).text).toBe(
      "12h left",
    )
    expect(tileWords(book(), { fraction: 0.9, left: 2520 }).text).toBe(
      "42m left",
    )
    expect(tileWords(book(), { fraction: 0.35, left: 43_000 }).said).toBe(
      "12 hours left",
    )
    expect(timeLeft(3570)).toBe("1h left")
    expect(timeLeft(61)).toBe("1m left")
  })

  it("says the percent where the length is not known", () => {
    expect(tileWords(book(), { fraction: 0.352 })).toEqual({
      text: "35%",
      said: "35% read",
    })
  })

  it("keeps the author of a book that is read, after a check", () => {
    // Mo: a read book shows its author, not the percent it was left at.
    expect(tileWords(book({ status: { name: "Read" } }), null)).toEqual({
      text: "Ada North",
      sign: "read",
      said: "Ada North, read",
    })
  })

  it("says how far a download is before anything else", () => {
    const files = {
      ebook: { downloadStatus: "QUEUED", downloadProgress: 0 },
      audiobook: { downloadStatus: "DOWNLOADING", downloadProgress: 45.4 },
    }
    expect(tileWords(book(files), { fraction: 0.5 })).toEqual({
      text: "45%",
      sign: { ring: expect.closeTo(0.454) },
      said: "Downloading, 45%",
    })
    expect(tileWords(book({ ebook: files.ebook }), null)).toEqual({
      text: "Waiting",
      sign: { ring: 0 },
      said: "Waiting to download",
    })
  })
})
