// LOFI-FORK: the podcasts section's rules (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  episodeFacts,
  episodeLine,
  episodePill,
  episodeTop,
  initialsOf,
  longDate,
} from "./episodePage"

const NOW = new Date(2026, 11, 25, 9, 41).getTime()
const at = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 8).getTime()

describe("episodeTop", () => {
  const side = { height: 82, atSide: true }
  const over = { height: 98, atSide: false }

  it("has Apple's large picture in the left half and on the upright open phone", () => {
    expect(episodeTop({ width: 475.5, height: 669 }, true, side)).toEqual({
      side: 300,
      top: 36,
    })
    expect(episodeTop({ width: 669, height: 951 }, false, over)).toEqual({
      side: 300,
      top: 108,
    })
  })

  it("has a smaller one on the closed phone, in Split View and on an iPhone", () => {
    expect(episodeTop({ width: 466, height: 678 }, false, side)).toEqual({
      side: 200,
      top: 36,
    })
    expect(episodeTop({ width: 469, height: 669 }, false, side).side).toBe(200)
    expect(episodeTop({ width: 402, height: 874 }, false, over)).toEqual({
      side: 200,
      top: 108,
    })
  })

  it("leaves room for the words on a phone on its side", () => {
    expect(episodeTop({ width: 678, height: 466 }, false, side).side).toBe(160)
    expect(episodeTop({ width: 874, height: 402 }, false, over).side).toBe(160)
  })
})

describe("longDate", () => {
  it("counts the hours of the first day", () => {
    expect(longDate(NOW - 17 * 3_600_000, NOW)).toBe("17h ago")
  })

  it("writes the month out, and the year of another one", () => {
    expect(longDate(at(2026, 12, 17), NOW)).toBe("December 17")
    expect(longDate(at(2025, 5, 3), NOW)).toBe("May 3, 2025")
    expect(longDate(null, NOW)).toBe("")
  })
})

describe("episodeLine", () => {
  it("has the date, the number and whether it was played", () => {
    expect(
      episodeLine(
        { publishedAt: at(2026, 12, 17), season: 7, number: 4, played: true },
        NOW,
      ),
    ).toBe("December 17 · S7 E4 · Played")
    expect(
      episodeLine(
        { publishedAt: null, season: null, number: null, played: false },
        NOW,
      ),
    ).toBe("")
  })
})

describe("episodePill", () => {
  const episode = { durationSeconds: 4140, positionSeconds: 0, played: false }

  it("says how long it is, and how much is left", () => {
    expect(episodePill(episode, false, 1).label).toBe("1h 9m")
    expect(
      episodePill({ ...episode, positionSeconds: 2040 }, false, 1),
    ).toEqual({ label: "35m left", spoken: "Resume, 35 minutes left" })
  })

  it("says what a tap does while it plays, after it was played, and without a length", () => {
    expect(episodePill(episode, true, 1).label).toBe("Pause")
    expect(episodePill({ ...episode, played: true }, false, 1).label).toBe(
      "Play Again",
    )
    expect(
      episodePill({ ...episode, durationSeconds: null }, false, 1).label,
    ).toBe("Play")
  })
})

describe("episodeFacts", () => {
  const nothing = {
    publishedAt: null,
    durationSeconds: null,
    season: null,
    number: null,
    audioBytes: null,
  }

  it("leaves out what is not known", () => {
    expect(episodeFacts(nothing, null)).toEqual([])
    expect(
      episodeFacts(nothing, { title: "The Harbour Log", author: null }),
    ).toEqual([{ id: "show", label: "Show", value: "The Harbour Log" }])
  })

  it("writes the facts out", () => {
    const facts = episodeFacts(
      {
        publishedAt: at(2026, 12, 17),
        durationSeconds: 4140,
        season: 7,
        number: 4,
        audioBytes: 48_300_000,
      },
      { title: "The Harbour Log", author: "Gull Point Radio" },
    )
    expect(facts.map(({ value }) => value)).toEqual([
      "The Harbour Log",
      "Gull Point Radio",
      "December 17, 2026",
      "1h 9m",
      "Season 7, Episode 4",
      "48.3 MB",
    ])
  })

  it("has the size of the file on the phone when it is there", () => {
    expect(
      episodeFacts({ ...nothing, audioBytes: 48_300_000 }, null, 51_000_000),
    ).toEqual([{ id: "size", label: "Size", value: "51 MB" }])
  })
})

describe("initialsOf", () => {
  it("takes the first and the last name", () => {
    expect(initialsOf("Ira Glass")).toBe("IG")
    expect(initialsOf("Sarah Jane Koenig")).toBe("SK")
    expect(initialsOf("Madonna")).toBe("M")
    expect(initialsOf("Élodie (host)")).toBe("É")
    expect(initialsOf("  ")).toBe("")
  })
})
