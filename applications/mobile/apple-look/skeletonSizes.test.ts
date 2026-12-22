// LOFI-FORK: the sizes the loading shapes share with the real content (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  CONTINUE_CARD,
  EPISODE_ROW,
  bookCoverSize,
  bookPageCoverSize,
  continueCardSize,
} from "./skeletonSizes"

describe("bookCoverSize", () => {
  it("is as tall as the book tile's cover", () => {
    expect(bookCoverSize()).toEqual({ width: 116, height: 176 })
    expect(bookCoverSize(232)).toEqual({ width: 232, height: 352 })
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

  it("is as wide as the room, at most 430", () => {
    expect(continueCardSize(350).width).toBe(350)
    expect(continueCardSize(900).width).toBe(430)
    expect(continueCardSize(-10).width).toBe(0)
  })
})

describe("EPISODE_ROW", () => {
  it("has a 56 pt square", () => {
    expect(EPISODE_ROW.square).toBe(56)
  })
})
