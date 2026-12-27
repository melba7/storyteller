// LOFI-FORK: tests for the top of a show's page (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  fieldWords,
  fitsTwoLines,
  melt,
  pictureStart,
  rgbOf,
  coverBeside,
  showFacts,
  showTop,
  whiteClock,
} from "./showPage"

/** The windows a show's picture stands in: the left half is what the open Duo gives it. */
const WINDOWS = {
  closed: { width: 466, height: 678 },
  "closed on its side": { width: 678, height: 466 },
  "the left half of the open Duo": { width: 475.5, height: 669 },
  "open and upright": { width: 669, height: 951 },
  "one half of Split View": { width: 469, height: 669 },
  iPhone: { width: 402, height: 874 },
  "iPhone on its side": { width: 874, height: 402 },
}

describe("the top of a show's page", () => {
  it.each(Object.entries(WINDOWS))(
    "shows the pill and two lines of words at once: %s",
    (_name, window) => {
      const { pill } = showTop(window)
      // The pill, the space under it, two lines and the line of facts.
      expect(pill + 48 + 17 + 44 + 28).toBeLessThan(window.height)
    },
  )

  it.each(Object.entries(WINDOWS))(
    "melts the picture away before it ends, around the pill: %s",
    (_name, window) => {
      const { side, from, to, pill } = showTop(window)
      expect(side).toBe(window.width)
      expect(from).toBeGreaterThan(0)
      expect(from).toBeLessThan(pill)
      expect(to).toBeGreaterThan(pill)
      expect(to).toBeLessThanOrEqual(side)
    },
  )

  it.each(Object.entries(WINDOWS))(
    "leaves nothing of the small print at a cover's foot beside the pill: %s",
    (_name, window) => {
      const { side, to } = showTop(window)
      expect(to).toBeLessThanOrEqual(side * 0.93)
    },
  )

  it("keeps the pill under the fold of a phone that is half folded and upright", () => {
    const upright = WINDOWS["open and upright"]
    const { from, to, pill } = showTop(upright, 475.5)
    expect(pill).toBeGreaterThanOrEqual(475.5 + 20)
    // The picture is whole over the fold but for its last points, and gone under the pill.
    expect(from).toBeGreaterThan(400)
    expect(to).toBeLessThanOrEqual(upright.width)
    // The words still end over the mini player.
    expect(pill + 48 + 17 + 44 + 28).toBeLessThan(upright.height - 139)
  })

  it("stands where Apple's does", () => {
    // Measured: the left half of the open Duo 312, open and upright 468, an iPhone 377.
    const near = (a: number, b: number) =>
      expect(Math.abs(a - b)).toBeLessThan(20)
    near(showTop({ width: 475.5, height: 669 }).pill, 312)
    near(showTop({ width: 669, height: 951 }).pill, 468)
    near(showTop({ width: 430, height: 932 }).pill, 377)
  })
})

describe("the picture beside a strip of buttons", () => {
  it("lies under one at the right, as Apple's", () => {
    expect(pictureStart("trailing", 20)).toBe(0)
    expect(pictureStart(null, 16)).toBe(0)
  })

  it("starts after one at the left, where covers have their names", () => {
    // The left half of Split View: iOS's buttons end 72 points from its edge, the words start at 104.
    const start = pictureStart("leading", 104)
    expect(start).toBeGreaterThanOrEqual(72)
    const { side, to } = showTop({ width: 469 - start, height: 669 })
    expect(start + side).toBe(469)
    // The whole cover is there, and a name in it starts about where the words do.
    expect(to).toBeLessThanOrEqual(side)
    expect(Math.abs(start + side * 0.08 - 104)).toBeLessThan(4)
  })
})

describe("the head of a show's page on a phone on its side", () => {
  const strip = { height: 82, atSide: true }
  const over = { height: 54, atSide: false }

  it("has the whole cover, over the mini player", () => {
    // The mini player begins 73 and 120 points over the lower edge there.
    for (const [room, bar, mini] of [
      [WINDOWS["closed on its side"], strip, 73],
      [WINDOWS["iPhone on its side"], over, 120],
    ] as const) {
      const place = coverBeside(room, bar)
      expect(place).not.toBeNull()
      expect(place!.top + place!.side).toBeLessThan(room.height - mini)
    }
  })

  it("starts under the bar where that lies over the page", () => {
    expect(coverBeside(WINDOWS["iPhone on its side"], over)?.top).toBe(54)
    expect(coverBeside(WINDOWS["closed on its side"], strip)?.top).toBe(36)
  })

  it("is there in no other window", () => {
    for (const [name, room] of Object.entries(WINDOWS))
      expect(coverBeside(room, strip) !== null, name).toBe(
        name.endsWith("on its side"),
      )
  })
})

describe("the melting picture", () => {
  it("starts with nothing and ends with the page, in the page's own colour", () => {
    const stops = melt([1, 49, 98]).split(/, (?=rgba)/)
    expect(stops[0]).toBe("rgba(1, 49, 98, 0.000)")
    expect(stops.at(-1)).toBe("rgba(1, 49, 98, 1.000)")
    expect(
      new Set(stops.map((stop) => stop.replace(/, [\d.]+\)$/, ""))).size,
    ).toBe(1)
  })

  it("leaves and arrives slowly", () => {
    const cover = melt([0, 0, 0])
      .split(/, (?=rgba)/)
      .map((stop) => Number(/([\d.]+)\)$/.exec(stop)?.[1]))
    const steps = cover.slice(1).map((value, i) => value - cover[i]!)
    expect(steps.every((step) => step > 0)).toBe(true)
    expect(steps[0]!).toBeLessThan(steps[5]! / 3)
    expect(steps.at(-1)!).toBeLessThan(steps[5]! / 3)
  })
})

describe("the line of facts", () => {
  it("has the first category and how often the show comes", () => {
    expect(showFacts(["Arts › Books", "Arts"], "Weekly")).toEqual([
      "Arts",
      "Weekly",
    ])
    expect(showFacts(["Arts › Books"], "")).toEqual(["Arts › Books"])
    expect(showFacts([], "")).toEqual([])
  })
})

describe("the two lines about a show", () => {
  it("are guessed to be enough for a short text only", () => {
    expect(fitsTwoLines("Facts.", 342)).toBe(true)
    expect(fitsTwoLines("a".repeat(72), 342)).toBe(true)
    expect(fitsTwoLines("a".repeat(90), 342)).toBe(false)
    expect(fitsTwoLines("a".repeat(90), 629)).toBe(true)
  })
})

describe("rgbOf", () => {
  it("reads a theme's colour and a cover's", () => {
    expect(rgbOf("#0b1426")).toEqual([11, 20, 38])
    expect(rgbOf("rgb(1, 49, 98)")).toEqual([1, 49, 98])
    expect(rgbOf("black")).toEqual([0, 0, 0])
  })
})

describe("the words in the search field", () => {
  it("are all there where they fit, and never cut off", () => {
    // Mo's text is one step larger than the design's: an iPhone, then the closed Duo, whose field has
    // 280 points for words. The longest need 284 there, and lost half of their last letter.
    expect(fieldWords(370, 1.12)).toBe("Search episodes and transcripts")
    expect(fieldWords(342, 1.12)).toBe("Episodes and transcripts")
    expect(fieldWords(342, 1)).toBe("Search episodes and transcripts")
    expect(fieldWords(320, 1.12)).toBe("Episodes and transcripts")
    expect(fieldWords(320, 1.5)).toBe("Search")
  })
})

describe("the clock over the coloured head", () => {
  it("is white while the page is on top and its head is under the clock", () => {
    expect(whiteClock({ focused: true, hasHead: true, headGone: false })).toBe(
      true,
    )
  })

  it("is the theme's once the page is covered or in another tab", () => {
    // A white clock left behind would stay white on the white page that opens over this one.
    expect(whiteClock({ focused: false, hasHead: true, headGone: false })).toBe(
      false,
    )
  })

  it("is the theme's without a head and once the head was scrolled away", () => {
    expect(whiteClock({ focused: true, hasHead: false, headGone: false })).toBe(
      false,
    )
    expect(whiteClock({ focused: true, hasHead: true, headGone: true })).toBe(
      false,
    )
  })
})
