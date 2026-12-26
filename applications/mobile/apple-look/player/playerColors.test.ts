import { describe, expect, it } from "vitest"

import { coverPalette } from "@/apple-look/coverPalette"
import {
  groundAt,
  groundImage,
  hexOf,
  pillColor,
  playerColors,
  quietFill,
} from "@/apple-look/player/playerColors"
import { contrastBetween } from "@/modules/podcasts/artworkTint"

describe("the player's colours", () => {
  it("takes the ground from the cover and steps from it", () => {
    const colors = playerColors({
      page: [60, 40, 20],
      deep: [30, 20, 10],
      card: [84, 64, 44],
    })
    // A cover that is not measured yet has only two colours, which are mixed.
    expect(colors.top).toBe("#3c2814")
    expect(colors.bottom).toBe("#1e140a")
    expect(colors.ink).toBe("#ffffff")
    // The same step on red, green and blue.
    expect(colors.tint).toBe(hexOf([175, 155, 135]))
    expect(colors.rest).toBe(hexOf([106, 86, 66]))
    expect(colors.loaded).toBe(hexOf([132, 112, 92]))
    expect(pillColor(colors)).toBe(hexOf([84, 64, 44]))
  })

  it("has the four measured colours of the ground when there are", () => {
    const cover = coverPalette([0.45, 0.14, 250])
    const colors = playerColors(cover)
    expect(colors.ground).toEqual(cover.player)
    expect([0, 0.45, 0.75, 1].map((at) => groundAt(colors, at))).toEqual(
      cover.player?.map(hexOf),
    )
  })

  it("is grey without a cover", () => {
    const { top, bottom } = playerColors(null)
    for (const color of [top, bottom]) {
      expect(color).toMatch(/^#(..)\1\1$/)
    }
  })

  it("lets the quiet words be read at every height, whatever the cover", () => {
    let least = 21
    for (let hue = 0; hue < 360; hue += 10)
      for (const chroma of [0, 0.03, 0.08, 0.14, 0.3])
        for (const lightness of [0.05, 0.3, 0.45, 0.6, 0.95]) {
          const colors = playerColors(coverPalette([lightness, chroma, hue]))
          for (const at of [0, 0.3, 0.6, 1])
            least = Math.min(
              least,
              contrastBetween(colors.tint, groundAt(colors, at)),
            )
        }
    expect(least).toBeGreaterThanOrEqual(4.5)
  })

  it("lets the words of Skip Ad be read on their quiet capsule", () => {
    // The last row stands at .72 of the glass on the open phone and at .94 on the closed one.
    const over = (fill: string, ground: string) => {
      const share = parseInt(fill.slice(7), 16) / 255
      const part = (color: string, from: number) =>
        parseInt(color.slice(from, from + 2), 16)
      const mixed = (from: number) =>
        part(ground, from) + (part(fill, from) - part(ground, from)) * share
      return hexOf([mixed(1), mixed(3), mixed(5)])
    }
    let least = 21
    for (let hue = 0; hue < 360; hue += 10)
      for (const chroma of [0, 0.08, 0.14, 0.3])
        for (const lightness of [0.05, 0.3, 0.45, 0.6, 0.95]) {
          const colors = playerColors(coverPalette([lightness, chroma, hue]))
          for (const at of [0.7, 0.85, 1])
            least = Math.min(
              least,
              contrastBetween(
                colors.quiet,
                over(quietFill(colors), groundAt(colors, at)),
              ),
            )
        }
    expect(least).toBeGreaterThanOrEqual(4.5)
  })

  it("says the ground's colour at every height, darker to the bottom", () => {
    const colors = playerColors(null)
    expect(groundAt(colors, 0)).toBe(colors.top)
    expect(groundAt(colors, 1)).toBe(colors.bottom)
    expect(groundAt(colors, -3)).toBe(colors.top)
    expect(groundAt(colors, 7)).toBe(colors.bottom)
    const levels = [0, 0.2, 0.45, 0.6, 0.75, 0.9, 1].map((at) =>
      parseInt(groundAt(colors, at).slice(1, 3), 16),
    )
    expect(levels).toEqual([...levels].sort((a, b) => b - a))
    expect(groundImage(colors)).toContain(`${colors.top} 0%`)
    expect(groundImage(colors)).toContain(`${colors.bottom} 100%`)
  })
})
