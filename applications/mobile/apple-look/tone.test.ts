import { describe, expect, it } from "vitest"

import { contrastBetween } from "@/modules/podcasts/artworkTint"

import { coverPalette } from "./coverPalette"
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

  it("can be read on every card a cover gives, and the words on its pill", () => {
    const faint: string[] = []
    for (let hue = 0; hue < 360; hue += 5)
      for (const chroma of [0, 0.03, 0.08, 0.14, 0.3])
        for (const lightness of [0.05, 0.3, 0.45, 0.6, 0.95]) {
          const { card } = coverPalette([lightness, chroma, hue])
          const { page, quiet, facts, pill, pillInk } = coverTone(card)
          const pairs = { quiet: [quiet, page], facts: [facts, page] }
          for (const [what, [words, ground]] of Object.entries({
            ...pairs,
            pill: [pillInk, pill],
          })) {
            const contrast = contrastBetween(hex(words!), hex(ground!))
            if (contrast < 4.5)
              faint.push(`${what} on ${page}: ${contrast.toFixed(2)}`)
          }
        }
    expect(faint).toEqual([])
  })

  it("have another step on a card only where Apple's can't be read", () => {
    // A dark blue card, and a teal one: its pill is nearer to the card, but can still be seen.
    expect(coverTone([1, 0, 60])).toMatchObject({
      quiet: "rgb(142, 141, 201)",
      pill: "rgb(46, 45, 105)",
    })
    const teal = coverTone([0, 117, 113])
    expect(contrastBetween(hex(teal.pill), hex(teal.page))).toBeGreaterThan(1.2)
  })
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
