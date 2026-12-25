// LOFI-FORK: the sizes the loading shapes share with the real content (see FORK.md).
import { describe, expect, it } from "vitest"

import { RADIUS } from "./look"
import {
  CONTINUE_CARD,
  EPISODE_LIST_ROW,
  EPISODE_ROW,
  artworkCorner,
  bookCoverSize,
  bookPageCoverSize,
  bookTileCover,
  continueCardSize,
  episodeListRowHeight,
  skeletonGridRows,
  skeletonRowCount,
  skeletonSides,
} from "./skeletonSizes"

describe("bookCoverSize", () => {
  it("is as tall as the book tile's cover", () => {
    expect(bookCoverSize()).toEqual({ width: 116, height: 176 })
    expect(bookCoverSize(232)).toEqual({ width: 232, height: 352 })
  })
})

describe("bookTileCover", () => {
  it("is four fifths of the box, with the blank room over and under it given up", () => {
    expect(bookTileCover()).toEqual({ room: 17, width: 93, height: 142 })
    expect(bookTileCover(178)).toEqual({ room: 27, width: 142, height: 216 })
  })

  it("never gives up part of the cover", () => {
    for (let width = 100; width <= 300; width += 1) {
      const { height } = bookCoverSize(width)
      expect(bookTileCover(width).height).toBeGreaterThanOrEqual(height * 0.8)
    }
  })
})

describe("bookPageCoverSize", () => {
  it("is 144 wide in a window under 700 pt high, else 176", () => {
    expect(bookPageCoverSize(699).width).toBe(144)
    expect(bookPageCoverSize(700).width).toBe(176)
    expect(bookPageCoverSize(700).height).toBe(267)
  })
})

describe("continueCardSize", () => {
  it("holds the cover over the buttons, inside the padding", () => {
    const { padding, cover, gap, buttonsHeight } = CONTINUE_CARD
    expect(continueCardSize(382).height).toBe(
      padding + cover.height + gap + buttonsHeight + padding,
    )
  })

  it("is as wide as the room, also on the open Duo", () => {
    expect(continueCardSize(350).width).toBe(350)
    expect(continueCardSize(900).width).toBe(900)
    expect(continueCardSize(-10).width).toBe(0)
  })
})

describe("EPISODE_ROW", () => {
  it("is a row in an order: a cover of 48 in 56", () => {
    expect(EPISODE_ROW.square).toBe(48)
    expect(EPISODE_ROW.height).toBe(56)
  })
})

describe("episodeListRowHeight", () => {
  it("is as tall as a row with text, 179 to 184 at the text size of Mo's phone", () => {
    expect(EPISODE_LIST_ROW.picture).toBe(90)
    // The date, two lines of title and two of text, with the pill of 29 under them.
    expect(episodeListRowHeight(1.118)).toBeGreaterThanOrEqual(179)
    expect(episodeListRowHeight(1.118)).toBeLessThanOrEqual(184)
  })

  it("grows with the text", () => {
    expect(episodeListRowHeight(2)).toBeGreaterThan(episodeListRowHeight(1))
  })
})

describe("skeletonRowCount", () => {
  it("fills the window with rows", () => {
    expect(skeletonRowCount(500)).toBe(9)
  })

  it("takes a row's own height, so taller episode rows are fewer", () => {
    expect(skeletonRowCount(900, episodeListRowHeight())).toBe(6)
  })

  it("is at least 4 and at most 12", () => {
    expect(skeletonRowCount(100)).toBe(4)
    expect(skeletonRowCount(2000)).toBe(12)
  })
})

describe("skeletonGridRows", () => {
  it("fills the window with whole rows, whatever is under the covers", () => {
    expect(skeletonGridRows(678, 160 + 65)).toBe(4)
    expect(skeletonGridRows(669, 160 + 65)).toBe(3)
  })

  it("is at least one and at most eight", () => {
    expect(skeletonGridRows(0, 200)).toBe(1)
    expect(skeletonGridRows(5000, 100)).toBe(8)
  })
})

describe("skeletonSides", () => {
  const frame = { left: 16, right: 84 }
  const insets = { left: 0, right: 84 }

  it("adds only what the loading page's own inset padding leaves out", () => {
    expect(skeletonSides("belowBar", frame, insets)).toEqual({
      paddingLeft: 16,
      paddingRight: 0,
    })
  })

  it("is the whole frame in a list without padding", () => {
    expect(skeletonSides("page", frame, insets)).toEqual({
      paddingLeft: 16,
      paddingRight: 84,
    })
  })

  it("is nothing in a padded container", () => {
    expect(skeletonSides("padded", frame, insets)).toEqual({
      paddingLeft: 0,
      paddingRight: 0,
    })
  })
})

describe("artworkCorner", () => {
  it("is the corner `Artwork` draws at that size", () => {
    expect(artworkCorner(56)).toBe(RADIUS.smallCover)
    expect(artworkCorner(111)).toBe(RADIUS.cover)
    expect(artworkCorner(300)).toBe(RADIUS.picture)
  })
})
