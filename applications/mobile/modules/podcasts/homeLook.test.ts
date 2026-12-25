// LOFI-FORK: the podcasts section's Home (see FORK.md).
import { describe, expect, it } from "vitest"

import { type ShelfEntry } from "./home"
import {
  agoLabel,
  cardLabel,
  cardLine,
  coverOnCard,
  pagesOfRows,
  plainText,
  restingAt,
  updateCadence,
} from "./homeLook"
import { SHOW_DATES_SQL } from "./homeSql"
import { type StoredEpisode } from "./library"
import { addEpisode, addShow, openTestDatabase } from "./testDatabase"

const now = new Date(2026, 10, 17, 12, 0).getTime()
const HOUR = 3_600_000
const DAY = 24 * HOUR

describe("cardLabel", () => {
  it("says once how the download stands, after the card's own words", () => {
    const words = ["The Boat", "Sea Stories", "New · 5h ago"] as const
    expect(cardLabel(...words, undefined)).toBe(
      "The Boat, Sea Stories. New · 5h ago",
    )
    expect(cardLabel(...words, "downloaded")).toBe(
      "The Boat, Sea Stories. New · 5h ago, Downloaded",
    )
    expect(cardLabel(...words, "failed")).toBe(
      "The Boat, Sea Stories. New · 5h ago, Download failed",
    )
  })
})

describe("agoLabel", () => {
  it("reads minutes, hours and days", () => {
    expect(agoLabel(now - 10_000, now)).toBe("now")
    expect(agoLabel(now - 12 * 60_000, now)).toBe("12m ago")
    expect(agoLabel(now - 17 * HOUR, now)).toBe("17h ago")
    expect(agoLabel(now - 5 * DAY, now)).toBe("5d ago")
    expect(agoLabel(now + HOUR, now)).toBe("now")
  })
  it("gives the date after thirty days", () => {
    expect(agoLabel(new Date(2026, 8, 1).getTime(), now)).toBe("Sep 1, 2026")
  })
})

describe("cardLine", () => {
  const entry = (kind: ShelfEntry["kind"], values: Partial<StoredEpisode>) =>
    ({
      kind,
      episode: { publishedAt: null, lastPlayedAt: null, ...values },
    }) as ShelfEntry
  it("says New from the publish date", () => {
    expect(cardLine(entry("new", { publishedAt: now - 17 * HOUR }), now)).toBe(
      "New · 17h ago",
    )
  })
  it("says Resume from the last play, else the publish date", () => {
    expect(
      cardLine(
        entry("resume", { lastPlayedAt: now - 5 * DAY, publishedAt: now }),
        now,
      ),
    ).toBe("Resume · 5d ago")
    expect(cardLine(entry("resume", { publishedAt: now - 2 * DAY }), now)).toBe(
      "Resume · 2d ago",
    )
  })
  it("says Played from the last play", () => {
    expect(
      cardLine(entry("played", { lastPlayedAt: now - 3 * DAY }), now),
    ).toBe("Played · 3d ago")
  })
  it("has no time for an undated episode", () => {
    expect(cardLine(entry("new", {}), now)).toBe("New")
  })
})

describe("the show's cover on a card", () => {
  // Apple's own are 142 on the closed Duo and 163 on the open one.
  it("is about as large as Apple's", () => {
    const scale = 1.118
    const closed = coverOnCard({ width: 247, height: 329 }, 3, scale)
    const open = coverOnCard({ width: 263, height: 351 }, 3, scale)
    expect(Math.abs(closed.side - 142)).toBeLessThan(6)
    expect(Math.abs(open.side - 163)).toBeLessThan(6)
  })
  it("is never cut and never touches the words", () => {
    for (const width of [208, 225, 247, 264, 285])
      for (const scale of [0.82, 1, 1.118, 1.3]) {
        const lines = width >= 277 ? 4 : 3
        const height = Math.max(300, Math.floor(width / 0.75))
        const { side, top } = coverOnCard({ width, height }, lines, scale)
        const words = (18.1 + lines * 17.89) * scale
        expect(side).toBeGreaterThan(90)
        expect(side).toBeLessThanOrEqual(width - 64)
        expect(top).toBeGreaterThanOrEqual(32)
        expect(top + side).toBeLessThan(height - 57 - words)
      }
  })
})

describe("plainText", () => {
  it("reads a link of the notes as its words", () => {
    expect(plainText("Read [the story](https://x.com/a), or [2]")).toBe(
      "Read the story, or [2]",
    )
  })

  it("strips markup, reads entities and collapses space", () => {
    expect(
      plainText(
        "<p>On <b>Friday</b>, the FAA&nbsp;said</p><p>Tom &amp; Jerry &#39;hi&#x21;</p>",
      ),
    ).toBe("On Friday, the FAA said Tom & Jerry 'hi!")
  })
  it("leaves an unknown entity and a bad number alone", () => {
    expect(plainText("a &foo; b &#99999999; c")).toBe("a &foo; b c")
  })
})

describe("updateCadence", () => {
  const every = (days: number, count = 6) =>
    Array.from({ length: count }, (_, i) => now - i * days * DAY)
  it("names daily, weekly, biweekly and monthly shows", () => {
    expect(updateCadence(every(1), now)).toBe("Updated Daily")
    expect(updateCadence(every(7), now)).toBe("Updated Weekly")
    expect(updateCadence(every(14), now)).toBe("Updated Biweekly")
    expect(updateCadence(every(30), now)).toBe("Updated Monthly")
  })
  it("uses the median, so one long break does not matter", () => {
    expect(
      updateCadence(
        [now, now - 7 * DAY, now - 14 * DAY, now - 21 * DAY, now - 100 * DAY],
        now,
      ),
    ).toBe("Updated Weekly")
  })
  it("says nothing with too few dates or an odd rhythm", () => {
    expect(updateCadence(every(7, 2), now)).toBe("")
    expect(updateCadence(every(120), now)).toBe("")
  })
  it("does not depend on the order of the dates", () => {
    expect(updateCadence(every(7).reverse(), now)).toBe("Updated Weekly")
  })
})

describe("the dates SQL", () => {
  it("gives each show's six newest dates, newest first, without added files", () => {
    const db = openTestDatabase()
    addShow(db, "s1")
    addShow(db, "local-files", "Your files")
    for (let i = 1; i <= 8; i++) {
      addEpisode(db, { id: `e${i}`, show_id: "s1", published_at: i * 100 })
    }
    addEpisode(db, { id: "u", show_id: "s1", published_at: null })
    addEpisode(db, { id: "f", show_id: "local-files", published_at: 5 })
    const found = db.prepare(SHOW_DATES_SQL).all() as {
      show_id: string
      published_at: number
    }[]
    expect(found.map((row) => row.published_at)).toEqual([
      800, 700, 600, 500, 400, 300,
    ])
    expect(new Set(found.map((row) => row.show_id))).toEqual(new Set(["s1"]))
  })
})

describe("where a row of cards rests", () => {
  it("is at the same card once the cards have another width", () => {
    // The third tile on a closed iPhone Duo, then on the open one, and back.
    expect(restingAt(2 * 184, 184, 232)).toBe(2 * 232)
    expect(restingAt(2 * 232, 232, 184)).toBe(2 * 184)
  })

  it("goes by the nearest card at the end of a row, where none stands at the edge", () => {
    expect(restingAt(3 * 184 - 40, 184, 232)).toBe(3 * 232)
  })

  it("stays where it is at the start, and as long as the cards keep their width", () => {
    expect(restingAt(0, 184, 232)).toBe(0)
    expect(restingAt(3 * 184 - 40, 184, 184)).toBe(3 * 184 - 40)
  })
})

describe("the pages of an episode shelf", () => {
  it("splits thirty episodes into ten pages of three", () => {
    const pages = pagesOfRows(Array.from({ length: 30 }, (_, i) => i))
    expect(pages).toHaveLength(10)
    expect(pages[0]).toEqual([0, 1, 2])
    expect(pagesOfRows([1, 2, 3, 4]).map((p) => p.length)).toEqual([3, 1])
    expect(pagesOfRows([])).toEqual([])
  })
})
