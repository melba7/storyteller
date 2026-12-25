import { describe, expect, it } from "vitest"

import { contrastBetween } from "@/modules/podcasts/artworkTint"

import { type Rgb, choiceOn, colorHex as hex, coverTone, stepUp } from "./tone"

/** The pages of real shows in Apple Podcasts, as measured. */
const PAGES: Record<string, Rgb> = {
  blue: [1, 49, 98],
  navy: [3, 13, 84],
  red: [92, 5, 1],
  green: [11, 49, 48],
  grey: [48, 48, 48],
}

describe("the quiet things on a coloured page", () => {
  it("are the page's own colour with the same step on every channel", () => {
    expect(coverTone(PAGES["blue"]!)).toMatchObject({
      page: "rgb(1, 49, 98)",
      quiet: "rgb(142, 190, 239)",
      pill: "rgb(46, 94, 143)",
      line: "rgb(44, 92, 141)",
      card: "rgb(25, 73, 122)",
    })
  })

  it("stop at 255", () => {
    expect(stepUp([200, 10, 0], 141)).toEqual([255, 151, 141])
  })

  it.each(Object.entries(PAGES))(
    "can be read on a %s page, on its pill and on its card",
    (_, page) => {
      const tone = coverTone(page)
      const ground = hex(tone.page)
      expect(contrastBetween(hex(tone.quiet), ground)).toBeGreaterThan(4.5)
      expect(contrastBetween(hex(tone.facts), ground)).toBeGreaterThan(4.5)
      expect(contrastBetween(hex(tone.quiet), hex(tone.card))).toBeGreaterThan(
        4.5,
      )
      expect(contrastBetween("#ffffff", hex(tone.pill))).toBeGreaterThan(4.5)
    },
  )
})

describe("a choice between a few words", () => {
  it("has iOS's own colours on black and on white", () => {
    const black = choiceOn({
      page: "#000000",
      card: "#1c1c1e",
      pill: "#2c2c2e",
      ink: "#ffffff",
      quiet: "#939398",
    })
    expect(black).toMatchObject({
      track: "#1c1c1e",
      word: "#939398",
      part: "rgb(99, 99, 102)",
      ink: "#ffffff",
    })
    expect(black.shadow).toBeUndefined()
    const white = choiceOn({
      page: "#ffffff",
      card: "#f2f2f7",
      pill: "#ebebef",
      ink: "#000000",
      quiet: "#6a6a6e",
    })
    expect(white).toMatchObject({ track: "#ebebef", part: "#ffffff" })
    expect(white.shadow).toBeDefined()
  })

  it.each(Object.entries(PAGES))(
    "shows the chosen one on a %s page, in the page's own colour",
    (_, page) => {
      const { track, word, part, ink } = choiceOn(coverTone(page))
      expect(contrastBetween(hex(ink), hex(part))).toBeGreaterThan(4.5)
      expect(contrastBetween(hex(word), hex(track))).toBeGreaterThan(4.5)
      expect(contrastBetween(hex(part), hex(track))).toBeGreaterThan(1.7)
    },
  )
})
