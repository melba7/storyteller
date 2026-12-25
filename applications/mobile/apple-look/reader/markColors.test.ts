import { describe, expect, it } from "vitest"

import { defaultPreferences } from "@/database/preferencesTypes"
import { contrastBetween } from "@/modules/podcasts/artworkTint"

import { HIGHLIGHTS, highlightTint, markOn, readerMarks } from "./markColors"

const THEMES = [
  ...defaultPreferences.colorThemes,
  { name: "white on black", foreground: "#ffffff", background: "#000000" },
  {
    name: "a green of one's own",
    foreground: "#cfe8c9",
    background: "#14301f",
  },
  { name: "quiet ink", foreground: "#8a8f94", background: "#000000" },
]

describe("marked words", () => {
  it.each(THEMES)("can be read in the theme $name", (page) => {
    for (const spoken of ["yellow", "#ffff00", "#0000ff", "#ff0000", "#000000"])
      for (const [name, { ground }] of Object.entries(
        readerMarks(spoken, page),
      ))
        expect(
          contrastBetween(ground, page.foreground),
          `${name} with ${spoken}`,
        ).toBeGreaterThanOrEqual(4.5)
  })

  it.each(THEMES)("are seen on the paper of $name", (page) => {
    for (const color of HIGHLIGHTS) {
      const { ground, line } = readerMarks(undefined, page)[color]
      expect(ground, color).not.toBe(page.background)
      expect(
        contrastBetween(line, page.background),
        `the line of ${color}`,
      ).toBeGreaterThan(1.3)
    }
  })

  it("have a ground of their own for each colour", () => {
    for (const page of THEMES) {
      const grounds = HIGHLIGHTS.map(
        (color) => markOn(highlightTint(color, page), page).ground,
      )
      expect(new Set(grounds).size).toBe(HIGHLIGHTS.length)
    }
  })

  it("take the colour that was chosen for reading aloud, and yellow before one is", () => {
    const [day] = THEMES
    expect(readerMarks("#00aaff", day!).spoken).toEqual(markOn("#00aaff", day!))
    const { spoken, yellow } = readerMarks("yellow", day!)
    expect(spoken).toEqual(yellow)
  })
})
