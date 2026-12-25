// LOFI-FORK: how the app writes a length of time (see docs/POLISH-DESIGN.md, FORK.md).
import { describe, expect, it } from "vitest"

import { shortLength, spokenLength, summedLength } from "./lengths"

describe("a length of time", () => {
  it("is written in one short form", () => {
    expect(shortLength(24 * 60)).toBe("24m")
    expect(shortLength(65 * 60)).toBe("1h 5m")
    expect(shortLength(2 * 3600)).toBe("2h")
    expect(shortLength(63 * 3600 + 6 * 60)).toBe("63h 6m")
  })

  it("is rounded to the minute, and has at least one", () => {
    expect(shortLength(10)).toBe("1m")
    expect(shortLength(59 * 60 + 40)).toBe("1h")
    expect(shortLength(3600 + 20)).toBe("1h")
  })

  it("is empty when it is not known", () => {
    for (const seconds of [null, undefined, 0, -5, Number.NaN, Infinity]) {
      expect(shortLength(seconds)).toBe("")
      expect(spokenLength(seconds)).toBe("")
    }
  })

  it("is said in whole words", () => {
    expect(spokenLength(60)).toBe("1 minute")
    expect(spokenLength(45 * 60)).toBe("45 minutes")
    expect(spokenLength(3600)).toBe("1 hour")
    expect(spokenLength(2 * 3600 + 5 * 60)).toBe("2 hours 5 minutes")
  })

  it("can be a sum that is still nothing", () => {
    expect(summedLength(0)).toBe("0m")
    expect(summedLength(Number.NaN)).toBe("0m")
    expect(summedLength(29)).toBe("under 1m")
    expect(summedLength(30)).toBe("1m")
    expect(summedLength(3 * 3600 + 12 * 60)).toBe("3h 12m")
  })
})
