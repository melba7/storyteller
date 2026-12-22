import { describe, expect, it } from "vitest"

import { contrastBetween } from "@/modules/podcasts/artworkTint"
import { inkFor } from "@/modules/podcasts/playerSheet"

import {
  bookByline,
  chapterCount,
  playerShade,
  soundsLabel,
  speedText,
} from "./bookPlayerChips"

describe("chapterCount", () => {
  it("counts from one", () => {
    expect(chapterCount(11, 30)).toBe("CHAPTER 12 OF 30")
    expect(chapterCount(0, 3)).toBe("CHAPTER 1 OF 3")
  })

  it("says nothing unless both numbers are known", () => {
    expect(chapterCount(-1, 30)).toBeNull()
    expect(chapterCount(0, 0)).toBeNull()
    expect(chapterCount(3, 3)).toBeNull()
  })
})

describe("chip words", () => {
  it("says whether the sounds are on", () => {
    expect(soundsLabel(true)).toBe("Sounds on")
    expect(soundsLabel(false)).toBe("Sounds off")
  })

  it("writes the speed with a times sign", () => {
    expect(speedText(1)).toBe("1×")
    expect(speedText(1.25)).toBe("1.25×")
  })
})

describe("bookByline", () => {
  const ada = { name: "Ada" }
  const theo = { name: "Theo" }

  it("names the authors and who reads", () => {
    expect(bookByline([ada], [theo])).toBe("Ada · read by Theo")
    expect(bookByline([ada, theo], [])).toBe("Ada, Theo")
  })

  it("does without what is not known", () => {
    expect(bookByline([], [theo])).toBe("Read by Theo")
    expect(bookByline([], [])).toBe("")
  })
})

describe("playerShade", () => {
  it("halves a dark cover's colour, as the player did before", () => {
    expect(playerShade("#204060")).toBe("#102030")
  })

  it("keeps white words readable over any cover", () => {
    for (const color of [
      "#ffffff",
      "#ffee00",
      "#00ffff",
      "#808080",
      "#000000",
    ]) {
      const shade = playerShade(color)
      expect(contrastBetween(shade, "#ffffff")).toBeGreaterThanOrEqual(7)
      expect(inkFor(shade)).toBe("#ffffff")
    }
  })
})
