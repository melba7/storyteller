// LOFI-FORK: the podcasts section's rules (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  EPISODE_HEAD,
  episodeFacts,
  episodeLine,
  episodePill,
  episodeTop,
  initialsOf,
  longDate,
  titleLines,
} from "./episodePage"

const NOW = new Date(2026, 11, 25, 9, 41).getTime()
const at = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 8).getTime()

describe("episodeTop", () => {
  const side = { height: 82, atSide: true }
  const over = { height: 98, atSide: false }
  /** Every position: the room, whether a list stands beside it, the bar, and the mini player. */
  const POSITIONS = {
    closed: [{ width: 466, height: 678 }, false, side, 72],
    open: [{ width: 475.5, height: 669 }, true, side, 72],
    "open, upright": [{ width: 669, height: 951 }, false, over, 139],
    "Split View": [{ width: 469, height: 669 }, false, side, 72],
    iPhone: [{ width: 402, height: 874 }, false, over, 139],
  } as const
  /** Mo's text size. */
  const scale = 1.118

  it("has a large picture beside a list and on the upright open phone", () => {
    const { closed, open, iPhone } = POSITIONS
    const upright = POSITIONS["open, upright"]
    const words = { lines: 2, scale }
    const place = (position: typeof open | typeof closed | typeof upright) =>
      episodeTop(position[0], position[1], position[2], words)
    expect(place(open)).toEqual({ side: 264, top: 36, across: false, gap: 36 })
    expect(place(upright).side).toBe(300)
    expect(place(closed)).toMatchObject({ side: 200, top: 36 })
    expect(episodeTop(iPhone[0], iPhone[1], iPhone[2], words)).toMatchObject({
      side: 200,
      top: 108,
    })
  })

  it.each(Object.entries(POSITIONS))(
    "keeps the main button over the mini player with a long title: %s",
    (_, [room, beside, bar, mini]) => {
      for (const lines of [1, 2, 3, 4, 5]) {
        const place = episodeTop(room, beside, bar, { lines, scale })
        const { underDate, underTitle, show, overButtons } = EPISODE_HEAD
        const words =
          20 + underDate + 36 * lines + underTitle + show + overButtons + 44
        const under = place.top + place.side + place.gap + words
        expect(under).toBeLessThanOrEqual(room.height - mini)
        expect(place.side).toBeGreaterThanOrEqual(120)
      }
    },
  )

  it("keeps the picture over the fold and the words under it while the phone is half folded", () => {
    const [room, beside, bar, mini] = POSITIONS["open, upright"]
    const fold = 475.5
    // Four lines of this width are a title of some 140 letters.
    for (const lines of [1, 2, 4]) {
      const place = episodeTop(room, beside, bar, { lines, scale }, fold)
      expect(place.top + place.side).toBeLessThanOrEqual(fold - 20)
      const words = place.top + place.side + place.gap
      expect(words).toBeGreaterThanOrEqual(fold + 20)
      // The date, the title, the show and the buttons.
      const height = 20 + 4 + 36 * lines + 12 + 32 + 24 + 44
      expect(words + height).toBeLessThanOrEqual(room.height - mini)
    }
  })

  it("puts the words beside the picture on a phone on its side", () => {
    const words = { lines: 3, scale }
    const place = episodeTop({ width: 678, height: 466 }, false, side, words)
    expect(place).toMatchObject({ side: 200, top: 36, across: true })
    // An iPhone's bar lies over the page there, and the picture starts under it.
    const low = { height: 54, atSide: false }
    expect(
      episodeTop({ width: 874, height: 402 }, false, low, words),
    ).toMatchObject({ side: 200, top: 54, across: true })
  })
})

describe("titleLines", () => {
  // The widths and the lines are read off pictures of the app at Mo's text size.
  const scale = 1.118
  it.each([
    ["The boat that did not come", 340, 2],
    ["The notary who signed twice", 340, 2],
    ["One honest minister, ferries and the bridge that opened early", 340, 3],
    ["Salt", 340, 1],
  ])("counts the lines of %s", (title, width, lines) => {
    expect(titleLines(title, width, scale)).toBe(lines)
  })

  it("takes more lines in larger text, and breaks a word that fits on none", () => {
    expect(titleLines("The boat that did not come", 340, 2)).toBe(3)
    expect(titleLines("W".repeat(40), 340, scale)).toBeGreaterThan(2)
    expect(titleLines("", 340, scale)).toBe(1)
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
