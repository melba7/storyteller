// LOFI-FORK: the podcasts section's full-screen player (see FORK.md).
import { describe, expect, it } from "vitest"

import { contrastBetween } from "./artworkTint"
import { PLAYER_FALLBACK_BACKGROUND } from "./playerLook"
import {
  dateWords,
  inkFor,
  isLightSheet,
  leftWords,
  miniSubtitle,
  noteTakesRow,
  sheetColors,
} from "./playerSheet"

describe("inkFor", () => {
  it("is white on dark colours and black on light ones", () => {
    expect(inkFor("#000080")).toBe("#ffffff")
    expect(inkFor("#102030")).toBe("#ffffff")
    expect(inkFor("#ffffff")).toBe("#000000")
    expect(inkFor("#f5e663")).toBe("#000000")
  })

  it("always reads at least as well as the other choice", () => {
    for (const color of ["#808080", "#e07030", "#3060c0", "#40a040"]) {
      const ink = inkFor(color)
      const other = ink === "#ffffff" ? "#000000" : "#ffffff"
      expect(contrastBetween(color, ink)).toBeGreaterThanOrEqual(
        contrastBetween(color, other),
      )
    }
  })
})

describe("sheetColors", () => {
  it("falls back to the dark colour with white ink", () => {
    for (const bad of [null, "blue", ""]) {
      const colors = sheetColors(bad)
      expect(colors.top).toBe(PLAYER_FALLBACK_BACKGROUND)
      expect(colors.ink).toBe("#ffffff")
    }
  })

  it("uses the artwork's colour and a darker bottom", () => {
    const colors = sheetColors("#000080")
    expect(colors.top).toBe("#000080")
    expect(colors.bottom).not.toBe(colors.top)
    expect(colors.mid).not.toBe(colors.top)
    expect(colors.mid).not.toBe(colors.bottom)
    expect(colors.ink).toBe("#ffffff")
  })

  it("takes a colour without its hash", () => {
    expect(sheetColors("000080").top).toBe("#000080")
  })

  it("keeps the softened text readable on a dark and on a light sheet", () => {
    for (const color of ["#000080", "#f5e663", "#ffffff"]) {
      const colors = sheetColors(color)
      expect(contrastBetween(colors.tint, colors.top)).toBeGreaterThan(3)
      expect(colors.rest).not.toBe(colors.fill)
    }
  })

  it("keeps quiet words on a lit row as readable as those on the sheet", () => {
    for (const color of ["#000080", "#335a70", "#e07030", "#f5e663", null]) {
      const colors = sheetColors(color)
      expect(contrastBetween(colors.quiet, colors.rest)).toBeGreaterThan(
        contrastBetween(colors.muted, colors.top),
      )
    }
  })

  it("says whether the sheet is light", () => {
    expect(isLightSheet("#ffffff")).toBe(true)
    expect(isLightSheet("#000080")).toBe(false)
    expect(isLightSheet(null)).toBe(false)
  })
})

describe("dateWords", () => {
  const now = new Date(2026, 10, 17).getTime()
  it("says the month and day this year", () => {
    expect(dateWords(new Date(2026, 10, 12).getTime(), now)).toBe("November 12")
  })
  it("adds the year for another year", () => {
    expect(dateWords(new Date(2024, 0, 5).getTime(), now)).toBe(
      "January 5, 2024",
    )
  })
  it("is empty without a date", () => {
    expect(dateWords(null, now)).toBe("")
    expect(dateWords(Number.NaN, now)).toBe("")
  })
})

describe("leftWords", () => {
  it("rounds up to whole minutes", () => {
    expect(leftWords(0, 721)).toBe("13m left")
    expect(leftWords(600, 1500)).toBe("15m left")
  })
  it("uses hours from sixty minutes", () => {
    expect(leftWords(0, 3600)).toBe("1h left")
    expect(leftWords(0, 3900)).toBe("1h 5m left")
  })
  it("is empty when finished or unknown", () => {
    expect(leftWords(100, 100)).toBe("")
    expect(leftWords(0, null)).toBe("")
    expect(leftWords(0, 0)).toBe("")
  })
})

describe("noteTakesRow", () => {
  it("leaves the note under the title where it fits", () => {
    expect(noteTakesRow("Skipped ad", 360, false)).toBe(false)
  })

  it("gives it the whole row where Undo leaves too little beside the artwork", () => {
    // A closed iPhone Duo's small player.
    expect(noteTakesRow("Skipped ad", 290, false)).toBe(true)
    expect(noteTakesRow("Skipped host plug", 360, false)).toBe(true)
    // The compact row, between the two round buttons of a minimized tab bar.
    expect(noteTakesRow("Skipped ad", 250, true)).toBe(true)
  })

  it("waits for the row's width", () => {
    expect(noteTakesRow("Skipped host plug", 0, false)).toBe(false)
  })
})

describe("miniSubtitle", () => {
  const now = new Date(2026, 10, 17).getTime()
  const published = new Date(2026, 10, 12).getTime()
  it("says the episode's date", () => {
    expect(miniSubtitle(published, now)).toBe("November 12")
  })
  it("is empty without a date", () => {
    expect(miniSubtitle(null, now)).toBe("")
  })
})
