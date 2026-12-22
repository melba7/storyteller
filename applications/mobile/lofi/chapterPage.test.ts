import { describe, expect, it } from "vitest"

import { chapterPage } from "./chapterPage"

/** Four places in the text of a chapter, as Readium counts them: the start of
 * each quarter. */
const quarters = [0, 0.25, 0.5, 0.75].map((progression, index) => ({
  href: "text/ch1.xhtml",
  type: "application/xhtml+xml",
  locations: { progression, position: index + 1 },
}))

describe("the page of a place in a chapter", () => {
  it("is the first page at the start", () => {
    expect(chapterPage(quarters, 0)).toBe(1)
  })

  it("counts three places to a page", () => {
    expect(chapterPage(quarters, 0.5)).toBe(1)
    expect(chapterPage(quarters, 0.75)).toBe(2)
  })

  it("is the last page after the last place, not page 0", () => {
    expect(chapterPage(quarters, 0.9)).toBe(2)
  })

  it("is page 1 anywhere in a chapter with a single place", () => {
    expect(chapterPage(quarters.slice(0, 1), 0.6)).toBe(1)
  })

  it("is not known for a chapter the phone's list does not have", () => {
    expect(chapterPage([], 0.5)).toBeNull()
  })
})
