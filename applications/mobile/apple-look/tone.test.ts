import { describe, expect, it } from "vitest"

import { contrastBetween } from "@/modules/podcasts/artworkTint"

import { type Rgb, coverTone, stepUp } from "./tone"

const hex = (color: string) =>
  `#${(color.match(/\d+/g) ?? [])
    .map((part) => Number(part).toString(16).padStart(2, "0"))
    .join("")}`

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
