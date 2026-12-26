// LOFI-FORK: the podcasts section's full-screen player (see FORK.md).
import { describe, expect, it } from "vitest"

import { dateWords, leftWords, miniSubtitle, noteTakesRow } from "./playerSheet"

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
