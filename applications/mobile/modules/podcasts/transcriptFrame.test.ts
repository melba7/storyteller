// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  MIN_SIDE,
  TALL_BAR,
  SHORT_BAR,
  searchOnTwoLines,
  transcriptFrame,
} from "./transcriptFrame"

const NO_INSETS = { top: 0, bottom: 0, left: 0, right: 0 }

/** The three sides add up to the screen: nothing is left over or cut off. */
function widths(frame: ReturnType<typeof transcriptFrame>) {
  return frame.padLeft + frame.columnWidth + frame.padRight
}

describe("the reading column", () => {
  it("fills a 320 pt screen between two 16 pt margins", () => {
    const frame = transcriptFrame({
      width: 320,
      height: 568,
      insets: { ...NO_INSETS, top: 20 },
      fontScale: 1,
    })
    expect(frame.columnWidth).toBe(288)
    expect(frame.padLeft).toBe(MIN_SIDE)
    expect(frame.padRight).toBe(MIN_SIDE)
  })

  it("fills a 402 pt phone held upright", () => {
    const frame = transcriptFrame({
      width: 402,
      height: 874,
      insets: { top: 62, bottom: 34, left: 0, right: 0 },
      fontScale: 1,
    })
    expect(frame.columnWidth).toBe(370)
    expect(widths(frame)).toBe(402)
  })

  it("stops at 680 pt and is centred, clear of the side insets, on a phone turned", () => {
    const frame = transcriptFrame({
      width: 874,
      height: 402,
      insets: { top: 0, bottom: 21, left: 59, right: 59 },
      fontScale: 1,
    })
    expect(frame.columnWidth).toBe(680)
    // 59 pt of inset, then half of the 756 - 680 left over.
    expect(frame.padLeft).toBe(97)
    expect(frame.padRight).toBe(97)
    expect(widths(frame)).toBe(874)
  })

  it("uses the open Duo's whole screen, with no gap for the hinge", () => {
    const upright = transcriptFrame({
      width: 700,
      height: 760,
      insets: NO_INSETS,
      fontScale: 1,
    })
    expect(upright.columnWidth).toBe(668)
    expect(upright.padLeft).toBe(16)
    expect(widths(upright)).toBe(700)
    const turned = transcriptFrame({
      width: 760,
      height: 700,
      insets: NO_INSETS,
      fontScale: 1,
    })
    expect(turned.columnWidth).toBe(680)
    expect(turned.padLeft).toBe(40)
    expect(turned.padRight).toBe(40)
  })

  it("keeps an odd leftover pixel on one side so the sides still add up", () => {
    const frame = transcriptFrame({
      width: 801,
      height: 700,
      insets: NO_INSETS,
      fontScale: 1,
    })
    expect(frame.columnWidth).toBe(680)
    expect(widths(frame)).toBe(801)
    expect(Math.abs(frame.padLeft - frame.padRight)).toBeLessThanOrEqual(1)
  })
})

describe("large text", () => {
  it("makes the column wider by the text size, up to 1.3 times", () => {
    const at = (fontScale: number) =>
      transcriptFrame({
        width: 1200,
        height: 800,
        insets: NO_INSETS,
        fontScale,
      }).columnWidth
    expect(at(1)).toBe(680)
    expect(at(1.15)).toBeCloseTo(782, 5)
    expect(at(1.3)).toBeCloseTo(884, 5)
    // Past 1.3 the column stops growing: 884 at text size 2.
    expect(at(2)).toBeCloseTo(884, 5)
  })

  it("still fits the screen at text size 2", () => {
    const frame = transcriptFrame({
      width: 874,
      height: 402,
      insets: { top: 0, bottom: 21, left: 59, right: 59 },
      fontScale: 2,
    })
    // 884 would not fit between the insets (756 pt), so the column is the room there is.
    expect(frame.columnWidth).toBe(756)
    expect(frame.padLeft).toBe(59)
    expect(frame.padRight).toBe(59)
  })

  it("takes a bad text size as the normal one", () => {
    for (const fontScale of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(
        transcriptFrame({
          width: 1200,
          height: 800,
          insets: NO_INSETS,
          fontScale,
        }).columnWidth,
      ).toBe(680)
    }
  })
})

describe("the search row", () => {
  it("keeps everything on one line in a wide column at the normal text size", () => {
    expect(searchOnTwoLines({ columnWidth: 680, fontScale: 1 })).toBe(false)
    expect(searchOnTwoLines({ columnWidth: 420, fontScale: 1 })).toBe(false)
    expect(searchOnTwoLines({ columnWidth: 884, fontScale: 1.3 })).toBe(false)
  })

  it("puts the counter and the arrows on a second line in a narrow column", () => {
    // A 320 pt screen, an upright phone and a Pro Max all have a column under 420 pt.
    expect(searchOnTwoLines({ columnWidth: 288, fontScale: 1 })).toBe(true)
    expect(searchOnTwoLines({ columnWidth: 370, fontScale: 1 })).toBe(true)
    expect(searchOnTwoLines({ columnWidth: 419, fontScale: 1 })).toBe(true)
  })

  it("puts them on a second line with text larger than 1.3, however wide the column", () => {
    expect(searchOnTwoLines({ columnWidth: 884, fontScale: 1.31 })).toBe(true)
    expect(searchOnTwoLines({ columnWidth: 756, fontScale: 2 })).toBe(true)
  })

  it("takes a bad text size as the normal one", () => {
    for (const fontScale of [0, -1, Number.NaN]) {
      expect(searchOnTwoLines({ columnWidth: 680, fontScale })).toBe(false)
    }
  })

  it("is part of the frame, chosen from the column the frame made", () => {
    const frame = (width: number, fontScale: number) =>
      transcriptFrame({ width, height: 800, insets: NO_INSETS, fontScale })
        .searchOnTwoLines
    // A 402 pt phone upright: a 370 pt column.
    expect(frame(402, 1)).toBe(true)
    // The same phone turned: a 680 pt column.
    expect(frame(874, 1)).toBe(false)
    // Turned, with text size 2: the column is the room there is, and the text is large.
    expect(frame(874, 2)).toBe(true)
  })
})

describe("the bottom bar and the space above and below", () => {
  it("is 52 pt on a short screen and 64 pt on a tall one", () => {
    const bar = (height: number) =>
      transcriptFrame({
        width: 874,
        height,
        insets: NO_INSETS,
        fontScale: 1,
      }).barHeight
    expect(bar(402)).toBe(SHORT_BAR)
    expect(bar(499)).toBe(52)
    expect(bar(500)).toBe(TALL_BAR)
    expect(bar(874)).toBe(64)
  })

  it("keeps the top row under the notch and the bar above the home indicator", () => {
    const frame = transcriptFrame({
      width: 402,
      height: 874,
      insets: { top: 62, bottom: 34, left: 0, right: 0 },
      fontScale: 1,
    })
    expect(frame.padTop).toBeGreaterThanOrEqual(62)
    expect(frame.padBottom).toBeGreaterThanOrEqual(34)
  })

  it("keeps a little room at the top and bottom where there are no insets", () => {
    const frame = transcriptFrame({
      width: 874,
      height: 402,
      insets: NO_INSETS,
      fontScale: 1,
    })
    expect(frame.padTop).toBeGreaterThan(0)
    expect(frame.padBottom).toBeGreaterThan(0)
  })
})

describe("before the screen is measured", () => {
  it("gives a column of nothing instead of a negative size", () => {
    const frame = transcriptFrame({
      width: 0,
      height: 0,
      insets: NO_INSETS,
      fontScale: 1,
    })
    expect(frame.columnWidth).toBe(0)
    expect(frame.padLeft).toBeGreaterThanOrEqual(0)
    expect(frame.padRight).toBeGreaterThanOrEqual(0)
  })
})
