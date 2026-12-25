import { describe, expect, it } from "vitest"

import {
  groundAt,
  groundImage,
  hexOf,
  loadedColor,
  pillColor,
  playerColors,
} from "@/apple-look/player/playerColors"

const cover = {
  page: [60, 40, 20],
  deep: [30, 20, 10],
  card: [84, 64, 44],
} as const

describe("the player's colours", () => {
  it("takes the ground from the cover and steps from it", () => {
    const colors = playerColors({
      page: [...cover.page],
      deep: [...cover.deep],
      card: [...cover.card],
    })
    expect(colors.top).toBe("#3c2814")
    expect(colors.bottom).toBe("#1e140a")
    expect(colors.ink).toBe("#ffffff")
    // The same step on red, green and blue.
    expect(colors.tint).toBe(hexOf([175, 155, 135]))
    expect(colors.rest).toBe(hexOf([106, 86, 66]))
    expect(loadedColor(colors)).toBe(hexOf([132, 112, 92]))
    expect(pillColor(colors)).toBe(hexOf([84, 64, 44]))
  })

  it("is grey without a cover", () => {
    const colors = playerColors(null)
    expect(colors.top).toBe("#303030")
    expect(colors.bottom).toBe("#161616")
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
