// LOFI-FORK: what a press looks like (see FORK.md).
import { describe, expect, it } from "vitest"

import { dims } from "./pressScale"

describe("what dims while it is pressed", () => {
  it("is a button, and never a cover or a row", () => {
    expect(dims("button", 400, 120)).toBe(true)
    expect(dims("tile", 40, 40)).toBe(false)
    expect(dims("row", 400, 44)).toBe(false)
  })

  it("goes by the size where nothing else says what it is", () => {
    // A round button, a wide pill, the player's play button
    expect(dims(undefined, 48, 48)).toBe(true)
    expect(dims(undefined, 390, 48)).toBe(true)
    expect(dims(undefined, 84, 84)).toBe(true)
    // A cover with its two lines, a big card, an episode's row
    expect(dims(undefined, 150, 190)).toBe(false)
    expect(dims(undefined, 390, 264)).toBe(false)
    expect(dims(undefined, 390, 72)).toBe(false)
  })
})
