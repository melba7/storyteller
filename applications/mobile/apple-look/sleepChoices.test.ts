// LOFI-FORK: the order and the words of a book's sleep times (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  SLEEP_SHEET_MINUTES,
  bookSleepTimes,
  minutesRoom,
  minutesWord,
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
      "5 min",
      "10 min",
      "15 min",
      "30 min",
      "45 min",
      "60 min",
      "90 min",
      "120 min",
    ])
    expect(times[2]!.label).toBe("15 minutes")
  })
})

describe("the minutes on the sheet of both sleep timers", () => {
  it("say what they are", () => {
    expect(SLEEP_SHEET_MINUTES.map(minutesWord)).toEqual(
      bookSleepTimes(false).map((each) => each.title),
    )
  })

  it("stand four beside each other at the sheet's largest words, or two where it is narrow", () => {
    /** What a row leaves for each of its buttons, 8 apart. */
    const share = (row: number, count: number) =>
      (row - 8 * (count - 1)) / count
    // The rows are 418 wide on the closed iPhone Duo, 354 on an iPhone and 327 on a small one.
    for (const fontScale of [0.82, 1, 1.118, 1.3, 3.1]) {
      expect(minutesRoom(fontScale)).toBeLessThanOrEqual(share(418, 4))
      expect(minutesRoom(fontScale)).toBeLessThanOrEqual(share(327, 2))
    }
    expect(minutesRoom(1)).toBeLessThanOrEqual(share(327, 4))
    expect(minutesRoom(1.3)).toBeGreaterThan(share(327, 4))
    // The words grow no further, and neither does their room.
    expect(minutesRoom(3.1)).toBe(minutesRoom(1.3))
  })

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
