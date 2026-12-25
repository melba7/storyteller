// LOFI-FORK: tests for the place in a transcript (see FORK.md).
import { describe, expect, it } from "vitest"

import { type TranscriptLine } from "./transcriptFormats"
import { createPlace } from "./transcriptPlace"

const lines = ["The boat", "came late", "and the boat left"].map(
  (text, index) => ({ start: index * 10, text }) as TranscriptLine,
)

describe("the place in a transcript", () => {
  it("begins with the voice", () => {
    expect(createPlace("").begin(lines)).toEqual({
      query: "",
      current: null,
      following: true,
      top: 0,
    })
  })

  it("begins at the words that were asked for, and does not follow then", () => {
    expect(createPlace("late").begin(lines)).toEqual({
      query: "late",
      current: 1,
      following: false,
      top: 1,
    })
    expect(createPlace("ship").begin(lines).following).toBe(true)
  })

  it("is where it was when a fold draws another list", () => {
    const place = createPlace("late")
    place.begin(lines)
    place.keep({ query: "boat", current: 2 })
    place.keep({ top: 2 })
    expect(place.top()).toBe(2)
    expect(place.begin(lines)).toEqual({
      query: "boat",
      current: 2,
      following: false,
      top: 2,
    })
  })
})
