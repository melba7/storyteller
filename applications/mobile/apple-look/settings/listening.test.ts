// LOFI-FORK: the time listened to podcasts and books (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  addDays,
  comparison,
  dayWords,
  periodOf,
  underBar,
} from "./listening"

/** A Friday. */
const TODAY = new Date(2026, 11, 25, 9, 30)
const HOUR = 3600

describe("the time listened", () => {
  it("adds podcasts and books up by day", () => {
    expect(
      addDays(
        { "2026-12-24": 60, "2026-12-25": 30 },
        { "2026-12-25": 90, "2026-12-01": 5 },
      ),
    ).toEqual({ "2026-12-01": 5, "2026-12-24": 60, "2026-12-25": 120 })
    expect(addDays({}, {})).toEqual({})
  })

  it("takes today and the six days before as the week, and compares with the week before", () => {
    const week = periodOf(
      {
        "2026-12-25": HOUR,
        "2026-12-19": HOUR,
        // The day before the week, and the last one of the week before.
        "2026-12-18": 600,
        "2026-12-12": 600,
        "2026-12-11": 9 * HOUR,
      },
      TODAY,
      7,
    )
    expect(week.bars.map(({ key }) => key)).toEqual([
      "2026-12-19",
      "2026-12-20",
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
    ])
    expect(week.seconds).toBe(2 * HOUR)
    expect(week.before).toBe(1200)
    expect(comparison(week)).toBe("1 h 40 min more than the 7 days before")
  })

  it("says less, as much, or nothing at all", () => {
    const bars = periodOf({}, TODAY, 30).bars
    expect(comparison({ seconds: 60, before: 180, bars })).toBe(
      "2 min less than the 30 days before",
    )
    expect(comparison({ seconds: 600, before: 610, bars })).toBe(
      "As much as the 30 days before",
    )
    // The first week: "6 h more than nothing" says nothing.
    expect(comparison({ seconds: 6 * HOUR, before: 0, bars })).toBeNull()
  })

  it("names the days", () => {
    const { bars } = periodOf({}, TODAY, 7)
    expect(bars.map((bar) => underBar(bar, 7)).join("")).toBe("SSMTWTF")
    expect(dayWords(bars[3]!)).toBe("Tuesday, Dec 22")
    const month = periodOf({}, TODAY, 30).bars
    expect(month.map((bar) => underBar(bar, 30)).filter(Boolean)).toEqual([
      "Dec 5",
      "Dec 15",
      "Dec 25",
    ])
  })
})
