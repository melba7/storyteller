import { describe, expect, it } from "vitest"

import { pageStays } from "./pageStays"

/** What becomes of the page through these moments, each with whether the book's sound plays. */
function through(...moments: ("front" | "away" | "away, playing")[]) {
  let stays = false
  return moments.map((moment) => {
    stays = pageStays(stays, moment === "front", moment === "away, playing")
    return stays
  })
}

describe("the reader's page while the app is away", () => {
  it("stays as it is through a locked phone, so the words are there at once", () => {
    expect(through("front", "away", "away", "front")).toEqual([
      true,
      true,
      true,
      true,
    ])
  })

  it("is taken down when the book is heard on without it", () => {
    expect(through("front", "away, playing")).toEqual([true, false])
    expect(through("front", "away", "away, playing")).toEqual([
      true,
      true,
      false,
    ])
  })

  it("is not made anew before the app is back in front", () => {
    expect(through("front", "away, playing", "away", "front")).toEqual([
      true,
      false,
      false,
      true,
    ])
    expect(through("away", "away")).toEqual([false, false])
  })
})
