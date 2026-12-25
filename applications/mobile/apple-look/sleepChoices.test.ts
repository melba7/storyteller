// LOFI-FORK: the order and the words of a book's sleep times (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  SLEEP_SHEET_MINUTES,
  bookSleepTimes,
  sleepClock,
  sleepSpoken,
} from "./sleepChoices"

describe("the Books sleep timer's times", () => {
  it("are listed shortest first", () => {
    for (const dev of [false, true]) {
      const times = bookSleepTimes(dev).map((each) => each.ms)
      expect(times).toEqual([...times].sort((a, b) => a - b))
      expect(times.every((ms) => ms > 0)).toBe(true)
    }
  })

  it("are minutes, up to two hours", () => {
    const times = bookSleepTimes(false)
    expect(times.map((each) => each.title)).toEqual([
      "5",
      "10",
      "15",
      "30",
      "45",
      "60",
      "90",
      "120",
    ])
    expect(times[2]!.label).toBe("15 minutes")
  })
})

describe("the minutes on the sheet of both sleep timers", () => {
  it("fill two rows of four", () => {
    expect(SLEEP_SHEET_MINUTES).toHaveLength(8)
    expect(bookSleepTimes(false).map((each) => each.ms / 60_000)).toEqual([
      ...SLEEP_SHEET_MINUTES,
    ])
  })
})

describe("the time left on the timer", () => {
  it("counts minutes over an hour as an hour", () => {
    expect(sleepClock(59.2)).toBe("1:00")
    expect(sleepClock(725)).toBe("12:05")
    expect(sleepClock(3725)).toBe("1:02:05")
    expect(sleepClock(-3)).toBe("0:00")
  })

  it("is said in words", () => {
    expect(sleepSpoken(725)).toBe("12 minutes")
    expect(sleepSpoken(40)).toBe("40 seconds")
    expect(sleepSpoken(61)).toBe("1 minute")
  })
})
