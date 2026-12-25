// LOFI-FORK: see placeDrag.ts and FORK.md.
import { describe, expect, it } from "vitest"

import { draggedTo, steppedTo } from "./placeDrag"

describe("a sideways drag on the reader's bar", () => {
  const chapter = { from: 3, width: 240, stop: 12 }

  it("goes from the page one is on, not to where the finger is", () => {
    expect(draggedTo({ ...chapter, moved: 0 })).toBe(3)
    expect(draggedTo({ ...chapter, moved: 20 })).toBe(4)
    expect(draggedTo({ ...chapter, moved: -40 })).toBe(1)
  })

  it("goes through the whole chapter with the width of the track", () => {
    expect(draggedTo({ ...chapter, from: 0, moved: 240 })).toBe(12)
    expect(draggedTo({ ...chapter, from: 12, moved: -240 })).toBe(0)
  })

  it("ends at the chapter's ends", () => {
    expect(draggedTo({ ...chapter, moved: 900 })).toBe(12)
    expect(draggedTo({ ...chapter, moved: -900 })).toBe(0)
  })

  it("stays where it is while there is nothing to go through", () => {
    expect(draggedTo({ from: 1, moved: 80, width: 0, stop: 12 })).toBe(1)
    expect(draggedTo({ from: 1, moved: 80, width: 240, stop: 0 })).toBe(1)
  })
})

describe("the same with VoiceOver", () => {
  it("goes one step in a short chapter and a twentieth of a long one", () => {
    expect(steppedTo({ from: 3, stop: 12, on: true })).toBe(4)
    expect(steppedTo({ from: 3, stop: 12, on: false })).toBe(2)
    expect(steppedTo({ from: 40, stop: 200, on: true })).toBe(50)
  })

  it("ends at the chapter's ends", () => {
    expect(steppedTo({ from: 12, stop: 12, on: true })).toBe(12)
    expect(steppedTo({ from: 0, stop: 12, on: false })).toBe(0)
  })
})
