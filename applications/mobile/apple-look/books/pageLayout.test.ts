// LOFI-FORK: where the cover, the buttons and the words of a book's page stand (see FORK.md).
import { describe, expect, it } from "vitest"

import { overButtons, pageCover, wideTop } from "./pageLayout"

describe("the cover at the top", () => {
  it("has its own shape and leaves room for the words", () => {
    const closed = { width: 342, height: 678 }
    expect(pageCover(closed, "text", false)).toBe(180)
    expect(pageCover(closed, "audio", false)).toBe(227)
    // An iPhone, and the left half of the open phone.
    expect(pageCover({ width: 362, height: 874 }, "text", false)).toBe(180)
    expect(pageCover({ width: 403, height: 669 }, "text", true)).toBe(266)
  })
})

describe("the cover beside the words", () => {
  const room = (width: number, height: number, left = 0, right = 0) => ({
    width,
    height,
    left,
    right,
  })
  const UPRIGHT = room(669, 951)
  const CLOSED_SIDE = room(678, 466, 84)
  /** What the bars leave under the cover's upper edge: over the tabs, or over the mini player. */
  const upright = { top: 92, under: 139 }
  const atSide = { top: 36, under: 72 }

  it("goes by the page's width alone", () => {
    expect(wideTop(UPRIGHT, upright, "text")).not.toBeNull()
    expect(wideTop(CLOSED_SIDE, atSide, "text")).not.toBeNull()
    expect(wideTop(room(874, 402, 62, 62), upright, "text")).not.toBeNull()
    // The closed phone, an iPhone, and either half of Split View.
    for (const narrow of [
      room(466, 678, 0, 84),
      room(402, 874),
      room(470, 669, 84),
    ])
      expect(wideTop(narrow, atSide, "text")).toBeNull()
  })

  it("has the buttons under the cover, as wide as it, and the words beside both", () => {
    expect(wideTop(UPRIGHT, upright, "text")).toEqual({
      cover: 248,
      column: 248,
      words: 353,
    })
    expect(wideTop(CLOSED_SIDE, atSide, "text")).toEqual({
      cover: 182,
      column: 182,
      words: 344,
    })
    // A square cover is not higher than a book is wide.
    expect(wideTop(UPRIGHT, upright, "audio")?.cover).toBe(248)
  })

  it("leaves the buttons free of the mini player when the page opens", () => {
    for (const [at, bars] of [
      [UPRIGHT, upright],
      [CLOSED_SIDE, atSide],
    ] as const) {
      const { cover } = wideTop(at, bars, "text")!
      const end = bars.top + cover * 1.5 + 20 + 48
      expect(end).toBeLessThanOrEqual(at.height - bars.under - 10)
    }
  })

  it("keeps a column that its buttons fit in under a small cover", () => {
    // An iPhone on its side.
    const { cover, column } = wideTop(room(874, 402, 62, 62), upright, "text")!
    expect(cover).toBe(100)
    expect(column).toBe(176)
  })
})

describe("overButtons", () => {
  it("lets no button lie on the fold of the half folded phone held upright", () => {
    const gap = overButtons(92 + 372, 475.5)
    expect(92 + 372 + gap).toBeCloseTo(487.5)
    // Flat they stand where they do on every page.
    expect(overButtons(92 + 372, null)).toBe(20)
  })

  it("leaves them where they are when they end over the fold", () => {
    // An audiobook's square cover.
    expect(overButtons(92 + 248, 475.5)).toBe(20)
  })
})
