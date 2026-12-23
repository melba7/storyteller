// LOFI-FORK: places that name no sentence (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type BookWithRelations } from "@/database/books"
import {
  type ReadiumLink,
  type ReadiumLocation,
  type ReadiumLocator,
} from "@/modules/readium/src/Readium.types"

import { contentsPlace, sentenceFrom } from "./bookPlace"

const phone = vi.hoisted(() => ({
  getResource: vi.fn(),
  locateLink: vi.fn(),
  getPositionsForBook: vi.fn(),
}))
vi.mock("@/modules/readium", () => ({
  getResource: phone.getResource,
  locateLink: phone.locateLink,
}))
vi.mock("@/database/books", () => ({
  getPositionsForBook: phone.getPositionsForBook,
}))

const XHTML = "application/xhtml+xml"

// Forty letters of text, with a new part in the middle of it.
const PAGES: Record<string, string> = {
  "Text/One%20page.xhtml": `<body>
    <p><span id="s1">The lamp burned.</span></p>
    <h2 id="two">Two</h2>
    <p><span id="s2">The boat was late.</span></p>
  </body>`,
}
const pages: ReadiumLink[] = [
  { href: "Text/cover.xhtml", type: XHTML },
  { href: "Text/One%20page.xhtml", type: XHTML },
  { href: "Text/map.xhtml", type: XHTML },
  { href: "Text/four.xhtml", type: XHTML },
  { href: "Text/last.xhtml", type: XHTML },
]
const book = {
  uuid: "a-a-a-a-a",
  ebook: { manifest: { readingOrder: pages } },
  readaloud: {
    epubManifest: { readingOrder: pages },
    audioManifest: { readingOrder: [{ href: "audio/1.mp3" }] },
  },
} as unknown as BookWithRelations

const place = (locations: ReadiumLocation): ReadiumLocator => ({
  href: "Text/One%20page.xhtml",
  type: XHTML,
  locations,
})

beforeEach(() => {
  phone.getResource.mockReset()
  phone.getResource.mockImplementation((_: string, { href }: ReadiumLink) =>
    PAGES[href] === undefined
      ? Promise.reject(new Error("gone"))
      : Promise.resolve(PAGES[href]),
  )
  phone.locateLink.mockReset()
  phone.getPositionsForBook.mockReset()
  phone.getPositionsForBook.mockResolvedValue(
    [
      ["Text/cover.xhtml", 0],
      ["Text/One%20page.xhtml", 0.2],
      ["Text/One%20page.xhtml", 0.4],
      ["Text/map.xhtml", 0.6],
    ].map(([href, totalProgression]) => ({
      href,
      type: XHTML,
      locations: { totalProgression },
    })),
  )
})

describe("contentsPlace", () => {
  it("knows how much of the book lies before a chapter", async () => {
    phone.locateLink.mockResolvedValue(place({ progression: 0 }))
    expect(
      await contentsPlace(book, "readaloud", { href: "Text/One%20page.xhtml" }),
    ).toEqual(place({ progression: 0, totalProgression: 0.2 }))
    expect(phone.getResource).not.toHaveBeenCalled()
  })

  it("knows it for a part in the middle of a page, and still leads there", async () => {
    phone.locateLink.mockResolvedValue(place({ fragments: ["two"] }))
    const { locations } = (await contentsPlace(book, "ebook", {
      href: "Text/One%20page.xhtml#two",
    }))!
    expect(locations?.fragments).toEqual(["two"])
    expect(locations?.progression).toBeCloseTo(17 / 39)
    expect(locations?.totalProgression).toBeCloseTo(0.2 + (17 / 39) * 0.4)
  })

  it("is the first chapter's for a heading without a page of its own, and none for a dead end", async () => {
    // A tap on such a heading ("Part One") wrote `null` over the book's place: it opened no more.
    phone.locateLink.mockImplementation((_: string, { href }: ReadiumLink) =>
      Promise.resolve(href === "#" ? null : place({ progression: 0 })),
    )
    const chapter = { href: "Text/One%20page.xhtml", title: "One" }
    const part = { href: "#", title: "Part One", children: [chapter] }
    expect(await contentsPlace(book, "readaloud", part)).toEqual(
      place({ progression: 0, totalProgression: 0.2 }),
    )
    expect(await contentsPlace(book, "ebook", { href: "#" })).toBeNull()
  })

  it("is the start of the page when the words can't tell where a spot is", async () => {
    // The entry of a picture's page (`part.xhtml#part`) kept the percent at 0.
    const start = { progression: 0, totalProgression: 0.2 }
    phone.locateLink.mockResolvedValue(place({ fragments: ["picture"] }))
    expect(await contentsPlace(book, "ebook", { href: "x" })).toEqual(
      place({ fragments: ["picture"], ...start }),
    )
    phone.getResource.mockRejectedValue(new Error("gone"))
    phone.locateLink.mockResolvedValue(place({ fragments: ["two"] }))
    expect(await contentsPlace(book, "ebook", { href: "x" })).toEqual(
      place({ fragments: ["two"], ...start }),
    )
  })

  it("is what the reader told for a book without a list of positions", async () => {
    phone.getPositionsForBook.mockResolvedValue(null)
    phone.locateLink.mockResolvedValue(place({ progression: 0 }))
    expect(await contentsPlace(book, "ebook", { href: "x" })).toEqual(
      place({ progression: 0 }),
    )
  })
})

describe("sentenceFrom", () => {
  const clip = (textResource: string, fragmentId: string, start: number) => ({
    relativeUrl: "audio/2.mp3",
    fragmentId,
    textResource,
    start,
    end: start + 1,
    duration: 1,
    locator: { href: textResource, type: XHTML },
  })
  const clips = [
    clip("Text/One page.xhtml", "s1", 4),
    clip("Text/One page.xhtml", "s2", 5),
    clip("Text/four.xhtml", "f1", 6),
  ]
  const from = async (locations: ReadiumLocation) =>
    (await sentenceFrom(book, place(locations), clips))?.start

  it("is the first one of a page", async () => {
    expect(await from({ progression: 0 })).toBe(4)
    expect(await from({})).toBe(4)
    expect(phone.getResource).not.toHaveBeenCalled()
  })

  it("is the next one after a spot in the page", async () => {
    expect(await from({ fragments: ["two"] })).toBe(5)
  })

  it("is the one that stands at a part of the page", async () => {
    expect(await from({ progression: 0.2 })).toBe(4)
    expect(await from({ progression: 0.8 })).toBe(5)
  })

  it("is the first one of the page when the page can't be read", async () => {
    phone.getResource.mockRejectedValue(new Error("gone"))
    expect(await from({ progression: 0.8 })).toBe(4)
  })

  it("is on the next page that is read aloud for one that is not", async () => {
    const at = (href: string) =>
      sentenceFrom(book, { href, type: XHTML }, clips)
    expect(await at("Text/map.xhtml")).toMatchObject({ start: 6 })
    // Before the first sentence the audio starts at its beginning, with what is said there.
    expect(await at("Text/cover.xhtml")).toEqual({
      relativeUrl: "audio/1.mp3",
      start: 0,
    })
    expect(await at("Text/last.xhtml")).toBeNull()
    expect(await at("Text/strange.xhtml")).toBeNull()
  })

  it("is nowhere without a sentence, as when the audiobook plays", async () => {
    // Its files are not the read-aloud book's: the player knew none of them and stayed empty.
    expect(await sentenceFrom(book, place({ progression: 0 }), [])).toBeNull()
  })
})
