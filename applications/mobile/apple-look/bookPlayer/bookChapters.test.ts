// LOFI-FORK: tests for the chapters of the Books player (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  bookChapters,
  chapterAfter,
  chapterAt,
  chapterBefore,
  chapterCount,
  chapterMarks,
  hasChapters,
} from "./bookChapters"

const EARLY = 3

/** Two files: the first holds the opening and chapters 1 and 2, the second chapter 3. */
const tracks = [
  { relativeUri: "a.mp3", title: "File A", duration: 300 },
  { relativeUri: "b.mp3", title: "File B", duration: 100 },
]
const readingOrder = [{ href: "a.mp3" }, { href: "b.mp3" }]
const toc = [
  { href: "a.mp3#t=0", title: "Opening" },
  {
    href: "a.mp3#t=20",
    title: "Part One",
    children: [
      { href: "a.mp3#t=20", title: "Chapter 1" },
      { href: "a.mp3#t=120.5", title: "Chapter 2" },
    ],
  },
  { href: "b.mp3", title: "Chapter 3" },
]
const chapters = bookChapters({ toc, readingOrder, tracks })

describe("the chapters of a book", () => {
  it("have their place and length, those of a part after the part", () => {
    expect(chapters.map(({ title, length }) => [title, length])).toEqual([
      ["Opening", 20],
      ["Part One", null],
      ["Chapter 1", 100.5],
      ["Chapter 2", 179.5],
      ["Chapter 3", 100],
    ])
    expect(chapters[4]).toMatchObject({
      relativeUri: "b.mp3",
      file: 1,
      start: 0,
    })
  })

  it("are found however deep they stand, as in several books in one", () => {
    const books = [
      {
        href: "a.mp3#t=0",
        title: "Book One",
        children: [
          {
            href: "a.mp3#t=0",
            title: "Part One",
            children: [
              { href: "a.mp3#t=0", title: "Chapter 1" },
              { href: "a.mp3#t=100", title: "Chapter 2" },
            ],
          },
        ],
      },
      { href: "b.mp3#t=0", title: "Book Two" },
    ]
    const deep = bookChapters({ toc: books, readingOrder, tracks })
    expect(deep.map(({ title, length }) => [title, length])).toEqual([
      ["Book One", null],
      ["Part One", null],
      ["Chapter 1", 100],
      ["Chapter 2", 200],
      ["Book Two", 100],
    ])
  })

  it("are known to be there before the audio is loaded", () => {
    expect(hasChapters({ toc, readingOrder })).toBe(true)
    expect(hasChapters({ toc: toc.slice(0, 1), readingOrder })).toBe(false)
    // Without a list of contents its files are the chapters.
    expect(hasChapters({ readingOrder })).toBe(true)
    expect(hasChapters({ readingOrder: readingOrder.slice(1) })).toBe(false)
    for (const nothing of [{}, null, undefined]) {
      expect(hasChapters(nothing)).toBe(false)
    }
  })

  it("are the files when the book has no list of contents", () => {
    const files = bookChapters({
      toc: undefined,
      readingOrder: undefined,
      tracks,
    })
    expect(files.map(({ title, length }) => [title, length])).toEqual([
      ["File A", 300],
      ["File B", 100],
    ])
  })

  it("leave out one whose file the book does not have", () => {
    const some = bookChapters({
      toc: [{ href: "gone.mp3", title: "Gone" }, ...toc],
      readingOrder,
      tracks,
    })
    expect(some[0]!.title).toBe("Opening")
  })
})

describe("the chapter that plays", () => {
  const titleAt = (file: number, position: number) =>
    chapters[chapterAt(chapters, { file, position }, EARLY)]?.title

  it("counts as begun a little before its start", () => {
    expect(titleAt(0, 0)).toBe("Opening")
    expect(titleAt(0, 117)).toBe("Chapter 1")
    expect(titleAt(0, 118)).toBe("Chapter 2")
  })

  it("is the last one of the files before at the start of a file", () => {
    // Today's player went back to the opening here: it compared the seconds of two files.
    const late = bookChapters({
      toc: [...toc.slice(0, 2), { href: "b.mp3#t=50", title: "Chapter 3" }],
      readingOrder,
      tracks,
    })
    const index = chapterAt(late, { file: 1, position: 10 }, EARLY)
    expect(late[index]?.title).toBe("Chapter 2")
  })
})

describe("the buttons beside the chapter's name", () => {
  const before = (file: number, position: number) => {
    const place = { file, position }
    return chapterBefore(chapters, chapterAt(chapters, place, EARLY), place)
      ?.title
  }

  it("go back to the start of the chapter first, then to the one before", () => {
    expect(before(0, 200)).toBe("Chapter 2")
    expect(before(0, 122)).toBe("Chapter 1")
    expect(before(1, 2)).toBe("Chapter 2")
    expect(before(0, 1)).toBe("Opening")
    // Chapter 1 begins where its part does.
    expect(before(0, 21)).toBe("Opening")
  })

  it("go on to the next one, and nowhere from the last", () => {
    expect(chapterAfter(chapters, 0)?.title).toBe("Part One")
    expect(chapterAfter(chapters, 4)).toBeNull()
    expect(chapterAfter(chapters, -1)).toBeNull()
  })
})

describe("the track", () => {
  it("has a mark where a chapter begins inside the file", () => {
    expect(chapterMarks(chapters, 0)).toEqual([20, 120.5])
    expect(chapterMarks(chapters, 1)).toEqual([])
  })
})

describe("the chapter's number", () => {
  it("counts from one", () => {
    expect(chapterCount(11, 30)).toBe("Chapter 12 of 30")
    expect(chapterCount(0, 3)).toBe("Chapter 1 of 3")
  })

  it("says nothing unless both numbers are known", () => {
    expect(chapterCount(-1, 30)).toBeNull()
    expect(chapterCount(0, 0)).toBeNull()
    expect(chapterCount(3, 3)).toBeNull()
  })
})
