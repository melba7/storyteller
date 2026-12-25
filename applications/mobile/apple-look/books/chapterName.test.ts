// LOFI-FORK: the name of the chapter that a book was left in (see FORK.md).
import { describe, expect, it } from "vitest"

import { chapterName } from "./chapterName"

type Book = Parameters<typeof chapterName>[0]

const AUDIO = {
  readingOrder: [
    { href: "one.mp3", duration: 600 },
    { href: "two.mp3", duration: 900 },
  ],
  toc: [
    { href: "one.mp3#t=0", title: "The Harbour" },
    { href: "two.mp3#t=0", title: "The Storm" },
    { href: "two.mp3#t=400", title: "The Lamp" },
  ],
}
const TEXT = {
  toc: [
    { href: "OEBPS/c1.xhtml", title: "The Harbour" },
    {
      href: "OEBPS/part2.xhtml",
      title: "Part Two",
      children: [{ href: "OEBPS/c2.xhtml#top", title: " The Storm " }],
    },
  ],
}

function book(locator: object | null, more: object = {}): Book {
  return {
    title: "The Salt Road",
    position: locator ? { locator } : null,
    ebook: null,
    audiobook: null,
    readaloud: null,
    ...more,
  } as unknown as Book
}

const heard = (href: string, seconds: number) => ({
  href,
  type: "audio/mpeg",
  locations: { fragments: [`t=${seconds}`] },
})

describe("chapterName", () => {
  it("is nothing for a book that was never opened", () => {
    expect(chapterName(book(null, { ebook: { manifest: TEXT } }))).toBeNull()
  })

  it("goes by the second in an audiobook's file", () => {
    const audiobook = { manifest: AUDIO }
    const at = (href: string, seconds: number) =>
      chapterName(book(heard(href, seconds), { audiobook }))
    expect(at("one.mp3", 5)).toBe("The Harbour")
    expect(at("two.mp3", 30)).toBe("The Storm")
    // The voice says a chapter's name a moment before the second that the contents give.
    expect(at("two.mp3", 398)).toBe("The Lamp")
  })

  it("goes by the page in a text, also under a part of the book", () => {
    const locator = { href: "OEBPS/c2.xhtml", type: "application/xhtml+xml" }
    expect(chapterName(book(locator, { ebook: { manifest: TEXT } }))).toBe(
      "The Storm",
    )
    expect(
      chapterName(book(locator, { readaloud: { epubManifest: TEXT } })),
    ).toBe("The Storm")
  })

  it("does not guess a name that the contents don't have", () => {
    const locator = { href: "OEBPS/map.xhtml", type: "application/xhtml+xml" }
    expect(
      chapterName(book(locator, { ebook: { manifest: TEXT } })),
    ).toBeNull()
  })

  it("does not say the book's own name again", () => {
    expect(
      chapterName(
        book({ ...heard("all.m4b", 60), title: "The Salt Road" }, {}),
      ),
    ).toBeNull()
  })
})
