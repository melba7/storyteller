// LOFI-FORK: the colours a page takes from a cover (see FORK.md).
import { describe, expect, it, test } from "vitest"

import { contrastBetween } from "@/modules/podcasts/artworkTint"

import {
  type MainColor,
  coverPalette,
  mainOfAverage,
  needsHairline,
  quietOnCard,
} from "./coverPalette"
import { type Rgb, STEP, coverTone, stepUp } from "./tone"

const hex = (color: Rgb) =>
  `#${color.map((part) => part.toString(16).padStart(2, "0")).join("")}`
const read = (color: string) =>
  hex((color.match(/\d+/g) ?? []).map(Number) as unknown as Rgb)

/** Worked out by the script that was fitted to Apple Podcasts' own pages. */
const FITTED: [string, MainColor, page: Rgb, card: Rgb][] = [
  ["blue", [0.62, 0.13, 250], [0, 44, 105], [0, 90, 157]],
  ["red", [0.45, 0.19, 29], [93, 0, 0], [165, 0, 0]],
  ["teal", [0.55, 0.09, 196], [0, 58, 60], [0, 103, 104]],
  ["cream", [0.86, 0.03, 95], [50, 46, 28], [83, 80, 69]],
  ["night blue", [0.15, 0.12, 264], [0, 8, 75], [1, 0, 60]],
  ["purple", [0.5, 0.22, 290], [48, 26, 102], [93, 51, 189]],
  ["white", [0.97, 0, 0], [48, 48, 48], [28, 28, 30]],
]

describe("the colours of a cover", () => {
  test.each(FITTED)("are Apple's for a %s one", (_, main, page, card) => {
    expect(coverPalette(main)).toMatchObject({ page, card })
  })

  it("let everything on them be read, whatever the cover", () => {
    const faint: string[] = []
    const check = (what: string, words: string, ground: Rgb) => {
      const contrast = contrastBetween(words, hex(ground))
      if (contrast < 4.5) faint.push(`${what}: ${contrast.toFixed(2)}`)
    }
    for (let hue = 0; hue < 360; hue += 10)
      for (const chroma of [0, 0.03, 0.08, 0.14, 0.3])
        for (const lightness of [0.05, 0.3, 0.45, 0.6, 0.95]) {
          const { page, card, player } = coverPalette([lightness, chroma, hue])
          const at = `${hue} ${chroma} ${lightness}`
          check(`quiet on the page ${at}`, read(coverTone(page).quiet), page)
          check(`white on the card ${at}`, "#ffffff", card)
          for (const ground of player!)
            check(
              `quiet in the player ${at}`,
              hex(stepUp(ground, STEP.quiet)),
              ground,
            )
        }
    expect(faint).toEqual([])
  })

  it("have quiet words on every card that can be read", () => {
    const faint: string[] = []
    for (let hue = 0; hue < 360; hue += 5)
      for (const chroma of [0, 0.02, 0.05, 0.1, 0.14, 0.2, 0.4])
        for (let lightness = 0; lightness <= 1; lightness += 0.05) {
          const { card } = coverPalette([lightness, chroma, hue])
          for (const [what, step] of [
            ["date", STEP.cardDate],
            ["notes", STEP.facts],
          ] as const) {
            const ink = hex(quietOnCard(card, step))
            const contrast = contrastBetween(ink, hex(card))
            if (contrast < 4.5)
              faint.push(`${what} on ${card.join()}: ${contrast.toFixed(2)}`)
          }
        }
    expect(faint).toEqual([])
  })

  it("change the step on a card only where it can't be read", () => {
    // Apple's blue card, and the red one of a strong red cover.
    expect(quietOnCard([0, 90, 157], STEP.cardDate)).toEqual([138, 228, 255])
    const onRed = quietOnCard([165, 0, 0], STEP.cardDate)
    expect(onRed[1]).toBeGreaterThan(STEP.cardDate)
    expect(onRed[1]).toBeLessThan(200)
    // A ground that nothing can be read on gets white, not an endless search.
    expect(quietOnCard([255, 255, 255], STEP.facts)).toEqual([255, 255, 255])
  })

  it("get darker towards the player's bottom", () => {
    for (const [, main] of FITTED) {
      const { page, deep, player } = coverPalette(main)
      const light = (color: Rgb) => color[0] + color[1] + color[2]
      expect(light(deep)).toBeLessThan(light(page))
      const stops = player!.map(light)
      expect(stops).toEqual([...stops].sort((a, b) => b - a))
    }
  })
})

describe("a colour that is only an average", () => {
  it("keeps its hue and gets stronger", () => {
    const [lightness, chroma, hue] = mainOfAverage("#5b3350")!
    expect(lightness).toBeCloseTo(0.3817, 3)
    expect(chroma).toBeCloseTo(0.0714 * 1.4, 3)
    expect(hue).toBeCloseTo(337.94, 1)
  })

  it("leaves a strong red as strong as it is", () => {
    const [, chroma] = mainOfAverage("#a8402f")!
    expect(chroma).toBeCloseTo(0.1406, 3)
  })

  it("stays grey where it is grey", () => {
    expect(mainOfAverage("#808080")).toEqual([expect.closeTo(0.6, 3), 0, 0])
  })

  it("is nothing when it can't be read", () => {
    expect(mainOfAverage("teal")).toBeNull()
  })
})

describe("the hairline around a cover", () => {
  it("is there only where the cover would run into the page", () => {
    // Black, a dark grey and white covers, as lightness in OKLab
    expect(needsHairline(0, "#000000")).toBe(true)
    expect(needsHairline(0.19, "#000000")).toBe(true)
    expect(needsHairline(0.35, "#000000")).toBe(false)
    expect(needsHairline(1, "#000000")).toBe(false)
    expect(needsHairline(1, "#ffffff")).toBe(true)
    expect(needsHairline(0.96, "#ffffff")).toBe(true)
    expect(needsHairline(0.85, "#ffffff")).toBe(false)
    expect(needsHairline(0, "#ffffff")).toBe(false)
  })
})
