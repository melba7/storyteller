// LOFI-FORK: tests for the speeds of both players (see FORK.md).
import { describe, expect, it } from "vitest"

import { fingerCanStep, speedAfter, speedOn, speedWord } from "./speedSteps"

const books = { min: 0.5, max: 4, step: 0.05 }
const podcasts = { min: 0.5, max: 3, step: 0.1 }

describe("the speed's steps", () => {
  it("go up and down without crumbs", () => {
    let speed = 1
    for (let i = 0; i < 7; i++) speed = speedAfter(speed, 1, books)
    expect(speed).toBe(1.35)
    for (let i = 0; i < 7; i++) speed = speedAfter(speed, -1, books)
    expect(speed).toBe(1)
  })

  it("end at the slowest and the fastest", () => {
    expect(speedAfter(4, 1, books)).toBe(4)
    expect(speedAfter(0.5, -1, books)).toBe(0.5)
    expect(speedOn(9, podcasts)).toBe(3)
  })

  it("can be hit by a finger on Podcasts' slider, but are too narrow on a book's", () => {
    expect(fingerCanStep(podcasts)).toBe(true)
    expect(fingerCanStep(books)).toBe(false)
  })

  it("lead from a speed between two steps to the next one", () => {
    expect(speedAfter(1.25, 1, podcasts)).toBe(1.3)
    expect(speedAfter(1.25, -1, podcasts)).toBe(1.2)
  })
})

describe("a speed in words", () => {
  it("has no needless zeros", () => {
    expect([1, 1.2, 1.25, 1.5].map(speedWord)).toEqual([
      "1×",
      "1.2×",
      "1.25×",
      "1.5×",
    ])
  })
})
