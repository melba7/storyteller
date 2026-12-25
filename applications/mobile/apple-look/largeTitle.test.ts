// LOFI-FORK: the Apple Podcasts look for the Books side (see FORK.md).
import { describe, expect, it } from "vitest"

import { largeTitleSize, sheetTitleSize } from "./largeTitle"

describe("largeTitleSize", () => {
  it("is iOS's 34 at the normal text size and below it", () => {
    expect(largeTitleSize(1)).toBe(34)
    expect(largeTitleSize(0.82)).toBe(34)
  })

  it("grows as iOS's own large titles do", () => {
    // iOS: 36 at XL, 38 at XXL, 44 and 48 at the first two accessibility sizes.
    expect(largeTitleSize(1.12)).toBe(36)
    expect(largeTitleSize(1.24)).toBe(38)
    expect(largeTitleSize(1.64)).toBe(44)
    expect(largeTitleSize(1.94)).toBe(48)
  })

  it("stays larger than the section headings, and stops at one and a half times", () => {
    // The headings are 28 and grow up to 1.5 times.
    for (const scale of [1, 1.12, 1.35, 1.94, 3.12]) {
      expect(largeTitleSize(scale)).toBeGreaterThan(28 * Math.min(1.5, scale))
    }
    expect(largeTitleSize(3.12)).toBe(51)
  })

  it("is a step smaller beside an iPhone Duo's strip, in the row of the clock", () => {
    // iOS's second title size: 28, 30 at XL, 32 at XXL, 34 at XXXL.
    expect(largeTitleSize(1, true)).toBe(28)
    expect(largeTitleSize(1.12, true)).toBe(30)
    expect(largeTitleSize(1.24, true)).toBe(32)
    expect(largeTitleSize(1.35, true)).toBe(34)
    // In that row it has no more room than this.
    expect(largeTitleSize(3.12, true)).toBe(42)
  })
})

describe("sheetTitleSize", () => {
  it("is as large as a row's title at every text size", () => {
    expect(sheetTitleSize(1)).toBe(17)
    expect(sheetTitleSize(1.118)).toBe(19)
  })

  it("stops where the bar's row has no more room", () => {
    expect(sheetTitleSize(3.12)).toBe(25)
  })
})
