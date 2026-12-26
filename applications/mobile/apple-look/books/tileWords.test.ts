// LOFI-FORK: the one quiet line under a book's title (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  countLine,
  kindOf,
  mostCanBeHeard,
  tileWords,
  timeLeft,
} from "./tileWords"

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

  it("says of a book that is read that it is, and keeps its author", () => {
    // Mo: a read book shows its author, not the percent it was left at. The check alone before the
    // name looked like a verified author.
    expect(tileWords(book({ status: { name: "Read" } }), null)).toEqual({
      text: "Read · Ada North",
      sign: "read",
      said: "Read, Ada North",
    })
  })

  it("does not repeat the name that is the page's title", () => {
    const written = book({ publicationDate: "2019-05-01T00:00:00.000Z" })
    const author = { group: "author", uuid: "a-n-1-1-1" } as const
    expect(tileWords(written, null, author)).toEqual({ text: "2019" })
    expect(tileWords(book(), null, author)).toEqual({ text: "" })
    expect(tileWords(book({ status: { name: "Read" } }), null, author)).toEqual(
      { text: "Read", sign: "read", said: "Read" },
    )
  })

  it("says which book of the series it is on the series' page", () => {
    const series = { group: "series", uuid: "t-c-1-1-1" } as const
    const inSeries = (position: number | null) =>
      book({ series: [{ uuid: "t-c-1-1-1", name: "Tides", position }] })
    expect(tileWords(inSeries(2), null, series)).toEqual({ text: "Book 2" })
    // Without a number the author still says more than nothing.
    expect(tileWords(inSeries(null), null, series).text).toBe("Ada North")
    expect(tileWords(inSeries(2), null).text).toBe("Ada North")
    const read = { ...inSeries(1), status: { name: "Read" } } as Book
    expect(tileWords(read, null, series)).toEqual({
      text: "Read · Book 1",
      sign: "read",
      said: "Read, Book 1",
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

  it("says that a download failed, where nothing else of the book is there", () => {
    const failed = { downloadStatus: "ERROR", downloadProgress: 12 }
    const here = { downloadStatus: "DOWNLOADED", downloadProgress: 100 }
    expect(tileWords(book({ audiobook: failed }), null)).toEqual({
      text: "Failed",
      sign: "failed",
      said: "The download failed",
    })
    expect(tileWords(book({ audiobook: failed, ebook: here }), null).text).toBe(
      "Ada North",
    )
  })
})

describe("what a book is", () => {
  const readaloud = book({ readaloud: { status: "ALIGNED" }, ebook: {} })
  const audiobook = book({ audiobook: {}, ebook: {} })
  const text = book({ ebook: {} })

  it("is said by VoiceOver for each of the three", () => {
    expect(kindOf(readaloud)).toBe("Readaloud")
    expect(kindOf(audiobook)).toBe("Audiobook")
    expect(kindOf(text)).toBe("Ebook")
    expect(kindOf(book())).toBeNull()
    // The server is still at work on this one, so it can only be read.
    expect(
      kindOf(book({ ebook: {}, readaloud: { status: "PROCESSING" } })),
    ).toBe("Ebook")
  })

  it("has a mark on the exception alone: a text where most books can be heard", () => {
    expect(mostCanBeHeard([readaloud, audiobook, text])).toBe(true)
    // In a library of texts a mark on each of them would mark nothing.
    expect(mostCanBeHeard([text, text, readaloud])).toBe(false)
    expect(mostCanBeHeard([text, readaloud])).toBe(false)
    expect(mostCanBeHeard([])).toBe(false)
  })

  it("asks a library once, and again when its books have changed", () => {
    const books = [readaloud, audiobook, text]
    expect(mostCanBeHeard(books)).toBe(true)
    expect(mostCanBeHeard([text])).toBe(false)
    expect(mostCanBeHeard(books)).toBe(true)
  })
})

describe("countLine", () => {
  const by = (...names: string[]) =>
    book({ authors: names.map((name) => ({ name })) })
  const series = { group: "series", uuid: "s-n-1-1-1" } as const

  it("says how many books there are", () => {
    expect(countLine([])).toBe("0 books")
    expect(countLine([by("Ada North")])).toBe("1 book")
    expect(countLine([by("Ada North"), by("Ada North")])).toBe("2 books")
  })

  it("names who wrote a series, where one and the same wrote all of it", () => {
    // Under the covers of a series stands which book each one is, and not its author.
    const both = by("Ada North", "Lu Best")
    expect(countLine([by("Ada North"), by("Ada North")], series)).toBe(
      "2 books · Ada North",
    )
    expect(countLine([both, both], series)).toBe("2 books · Ada North, Lu Best")
    expect(countLine([both, by("Ada North")], series)).toBe("2 books")
    expect(countLine([by()], series)).toBe("1 book")
    expect(
      countLine([by("Ada North")], { group: "author", uuid: "a-n-1-1-1" }),
    ).toBe("1 book")
  })
})
