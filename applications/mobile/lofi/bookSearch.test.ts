// LOFI-FORK: finding words in a book (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  type SearchChapter,
  chapterTitles,
  findInBook,
  foundLocator,
  foundParts,
  isLater,
  placeInBook,
  readSoFar,
  searchChapter,
  spokenClips,
  stillAt,
} from "./bookSearch"

const chapter = (href: string, ...sentences: string[]): SearchChapter =>
  searchChapter(
    href,
    `<body>${sentences
      .map((text, i) => `<p><span id="${href}-s${i}">${text}</span></p>`)
      .join("")}</body>`,
  )

const book = [
  chapter(
    "one.xhtml",
    "The lamp had burned for eleven winters.",
    "Nobody asked who trimmed the wick.",
    "Ada\u2019s boat was late.",
  ),
  chapter(
    "two.xhtml",
    "The boat came at last.",
    "The harbour was full of lamps, and one burned blue.",
  ),
]

const words = (query: string) =>
  findInBook(book, query).map((found) =>
    foundParts(book[found.chapter]!, found)
      .filter((part) => part.found)
      .map((part) => part.text)
      .join("|"),
  )

describe("findInBook", () => {
  it("finds the words as they stand, in the book's order", () => {
    expect(findInBook(book, "the lamp").map((f) => f.chapter)).toEqual([0])
    expect(words("boat")).toEqual(["boat", "boat"])
  })

  it("does not care about capitals, marks and apostrophes", () => {
    expect(words("adas BOAT")).toEqual(["Ada\u2019s boat"])
    expect(words("lamps and one")).toEqual(["lamps, and one"])
  })

  it("finds a word that is still being typed, but not the middle of one", () => {
    expect(words("wint")).toEqual(["wint"])
    expect(words("inters")).toEqual([])
  })

  it("finds words that stand near each other when they are not said in a row", () => {
    expect(words("lamp burned winters")).toEqual(["lamp|burned|winters"])
    expect(words("burned lamp")).toEqual(["lamp|burned", "lamp|burned"])
    expect(words("wick boat last")).toEqual([])
  })

  it("finds nothing for nothing", () => {
    expect(findInBook(book, "  ")).toEqual([])
    expect(findInBook(book, "?!")).toEqual([])
  })

  it("stops at the limit", () => {
    expect(findInBook(book, "the", 2)).toHaveLength(2)
  })
})

describe("foundParts", () => {
  it("shows some words before and after, cut between words", () => {
    const long = chapter(
      "long.xhtml",
      `${"before ".repeat(40)}the needle ${"after ".repeat(60)}end`,
    )
    const [found] = findInBook([long], "needle")
    const parts = foundParts(long, found!)
    const text = parts.map((part) => part.text).join("")
    expect(text).toMatch(/^\u2026(before )+the needle (after )*after\u2026$/)
    expect(text.length).toBeLessThan(220)
    expect(parts.filter((part) => part.found)).toEqual([
      { text: "needle", found: true },
    ])
  })
})

describe("the listener's place", () => {
  const [first, second] = findInBook(book, "boat") as [never, never]

  it("is the sentence that is read now", () => {
    const place = placeInBook(book, {
      href: "one.xhtml",
      type: "application/xhtml+xml",
      locations: { fragments: ["one.xhtml-s2"], progression: 0 },
    })
    expect(place).toEqual({ chapter: 0, at: 75, end: 95 })
    expect(isLater(first, place)).toBe(false)
    expect(isLater(second, place)).toBe(true)
  })

  it("is all of the page on the screen when the reader tells its first sentence", () => {
    const [wick] = findInBook(book, "wick")
    const at = (locations: object) =>
      placeInBook(book, {
        href: "one.xhtml",
        type: "application/xhtml+xml",
        locations: {
          fragments: ["one.xhtml-s0"],
          progression: 0,
          ...locations,
        },
      })
    // The number of the position comes with the reader's places. The voice's have none.
    expect(isLater(wick!, at({ position: 2 }))).toBe(false)
    expect(isLater(second, at({ position: 2 }))).toBe(true)
    expect(isLater(wick!, at({}))).toBe(true)
  })

  it("has less room with large letters, which make a page of few words", () => {
    const room = (locations: object, scale?: number) => {
      const place = placeInBook(
        book,
        { href: "one.xhtml", type: "application/xhtml+xml", locations },
        scale,
      )!
      return place.end - place.at
    }
    const told = { fragments: ["one.xhtml-s0"], position: 1 }
    expect(room(told)).toBe(1500)
    expect(room(told, 2)).toBe(375)
    expect(room({ progression: 0 }, 2)).toBe(375)
  })

  it("is a part of the chapter when no sentence is known, with a page of room", () => {
    const place = placeInBook(book, {
      href: "one.xhtml",
      type: "application/xhtml+xml",
      locations: { progression: 0.5 },
    })
    expect(place?.chapter).toBe(0)
    expect(isLater(first, place)).toBe(false)
    expect(isLater(second, place)).toBe(true)
  })

  it("is the start for a book that was never opened, and unknown for a strange one", () => {
    expect(placeInBook(book, undefined)).toEqual({ chapter: 0, at: 0, end: 0 })
    expect(
      placeInBook(book, { href: "other.xhtml", type: "text/html" }),
    ).toBeNull()
    expect(isLater(second, null)).toBe(false)
  })
})

describe("a listener who looks something up", () => {
  const early = { chapter: 0, at: 10, end: 40 }
  const late = { chapter: 1, at: 5000, end: 5040 }
  const find = { chapter: 1, at: 5000, end: 5004, marks: [] }

  it("has read as far as they were before the first find while they try one after the other", () => {
    expect(readSoFar(find, late, early)).toBe(early)
    // A look back at the start of the book does not make the rest of it unread.
    expect(readSoFar({ ...find, chapter: 0, at: 10 }, early, late)).toBe(late)
  })

  it("has read as far as they are when they read on, or came there in another way", () => {
    const onward = { ...late, at: 9000, end: 9040 }
    expect(readSoFar(find, onward, early)).toBe(onward)
    // A look at a later chapter from the contents and back again gives nothing away.
    expect(readSoFar(null, early, late)).toBe(early)
    expect(readSoFar(find, late, null)).toBe(late)
  })

  it("is still at a find until they read on from it", () => {
    const at = (place: number, chapter = 1) => ({
      chapter,
      at: place,
      end: place + 40,
    })
    expect(stillAt(find, at(4980))).toBe(true)
    // The page that shows it may begin well before it.
    expect(stillAt(find, at(3000))).toBe(true)
    expect(stillAt(find, at(9000))).toBe(false)
    expect(stillAt(find, at(5000, 0))).toBe(false)
    expect(stillAt(find, null)).toBe(false)
    expect(stillAt(null, at(5000))).toBe(false)
  })

  it("is still at a find in a long chapter without a voice, whose pictures move its pages", () => {
    const long = [chapter("long.xhtml", "The sea was calm. ".repeat(3400))]
    const read = (progression: number) =>
      placeInBook(long, {
        href: "long.xhtml",
        type: "application/xhtml+xml",
        locations: { progression },
      })
    // Five of the chapter's fifty-five pages are pictures at its front.
    const shown = { ...find, chapter: 0, at: 12_000 }
    expect(stillAt(shown, read(15 / 55))).toBe(true)
    expect(stillAt(shown, read(22 / 55))).toBe(false)
  })

  it("has read on from a find after some pages, even in a book that is one long chapter", () => {
    const long = [chapter("long.xhtml", "The sea was calm. ".repeat(34_000))]
    const shown = { ...find, chapter: 0, at: 200_000 }
    const read = (at: number) =>
      placeInBook(long, {
        href: "long.xhtml",
        type: "application/xhtml+xml",
        locations: { progression: at / 612_000 },
      })
    expect(stillAt(shown, read(208_000))).toBe(true)
    expect(stillAt(shown, read(215_000))).toBe(false)
  })
})

describe("foundLocator", () => {
  const position = (href: string, totalProgression: number) => ({
    href,
    type: "application/xhtml+xml",
    locations: { totalProgression },
  })
  const positions = [
    position("cover.xhtml", 0),
    position("one.xhtml", 0.2),
    position("one.xhtml", 0.4),
    position("two.xhtml", 0.6),
  ]

  it("leads to the sentence that is read aloud", () => {
    const [found] = findInBook(book, "wick")
    const spoken = new Set(["one.xhtml-s0", "one.xhtml-s1", "one.xhtml-s2"])
    expect(foundLocator(book[0]!, found!, positions, spoken)).toEqual({
      href: "one.xhtml",
      type: "application/xhtml+xml",
      locations: {
        fragments: ["one.xhtml-s1"],
        progression: 40 / 95,
        totalProgression: expect.closeTo(0.2 + (40 / 95) * 0.4),
      },
    })
  })

  it("leads to the words themselves in a book without a voice", () => {
    const [found] = findInBook(book, "came at last")
    const locator = foundLocator(book[1]!, found!, positions, new Set())
    expect(locator.text).toEqual({
      before: "The boat ",
      highlight: "came at last",
      after: ". The harbour was full of lamps, and one burned blue.",
    })
    expect(locator.locations?.fragments).toBeUndefined()
    expect(locator.locations?.totalProgression).toBeCloseTo(
      0.6 + (9 / 73) * 0.4,
    )
  })
})

describe("spokenClips", () => {
  const clip = (textResource: string, fragmentId: string) => ({
    relativeUrl: "audio/1.mp3",
    fragmentId,
    textResource,
    start: 0,
    end: 1,
    duration: 1,
    locator: { href: textResource, type: "application/xhtml+xml" },
  })

  it("are the sentences of one page, however its name and theirs are written", () => {
    const clips = [
      clip("Text/Part One.xhtml", "s1"),
      clip("/Text/Part%20One.xhtml", "Text/Part%20One.xhtml#s2"),
      clip("Text/Part Two.xhtml", "s3"),
    ]
    const spoken = spokenClips(clips, "Text/Part%20One.xhtml")
    expect([...spoken.keys()]).toEqual(["s1", "s2"])
    expect(spoken.get("s2")).toBe(clips[1])
    expect(spokenClips(null, "Text/Part%20One.xhtml").size).toBe(0)
  })
})

describe("chapterTitles", () => {
  it("gives a page without a title of its own that of the page before", () => {
    const pages = ["cover", "one", "one-more", "two"].map((href) =>
      chapter(`${href}.xhtml`, "Words."),
    )
    expect(
      chapterTitles(pages, [
        { href: "one.xhtml", title: "One" },
        { href: "two.xhtml#top", title: "Two" },
      ]),
    ).toEqual(["", "One", "One", "Two"])
  })
})
