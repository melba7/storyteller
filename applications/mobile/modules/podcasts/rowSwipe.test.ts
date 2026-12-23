// LOFI-FORK: the podcasts section's episode rows (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import {
  SWIPE_BUTTON_WIDTH,
  createOpenRow,
  fullSwipeDistance,
  rowActions,
  swipedSide,
} from "./rowSwipe"

describe("how far a row is swiped", () => {
  it("opens the button first, and does it from the middle of the row on", () => {
    expect(swipedSide(SWIPE_BUTTON_WIDTH, 370)).toBeNull()
    expect(swipedSide(184, 370)).toBeNull()
    expect(swipedSide(185, 370)).toBe("next")
    expect(swipedSide(-184, 370)).toBeNull()
    expect(swipedSide(-185, 370)).toBe("played")
  })

  it("never does it before the whole button is out, on a narrow row either", () => {
    expect(fullSwipeDistance(100)).toBeGreaterThan(SWIPE_BUTTON_WIDTH)
  })

  it("does nothing for a row whose width is not known yet", () => {
    expect(swipedSide(300, 0)).toBeNull()
  })
})

describe("what a row can do", () => {
  const spoken = (episode: { played: boolean; preview: boolean }) =>
    rowActions(episode).map((action) => [action.name, action.spoken])

  it("plays the episode next or changes its played mark", () => {
    expect(spoken({ played: false, preview: false })).toEqual([
      ["next", "Play Next"],
      ["played", "Mark as Played"],
    ])
    expect(spoken({ played: true, preview: false })).toEqual([
      ["next", "Play Next"],
      ["played", "Mark as Unplayed"],
    ])
  })

  it("has no played mark for an episode that is not in the library", () => {
    expect(spoken({ played: false, preview: true })).toEqual([
      ["next", "Play Next"],
    ])
  })
})

describe("the open row", () => {
  it("closes when another one opens", () => {
    const rows = createOpenRow()
    const first = vi.fn()
    const second = vi.fn()
    rows.opened(first)
    rows.opened(first)
    expect(first).not.toHaveBeenCalled()
    rows.opened(second)
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).not.toHaveBeenCalled()
  })

  it("closes when its list scrolls", () => {
    const rows = createOpenRow()
    rows.close()
    const first = vi.fn()
    rows.opened(first)
    rows.close()
    expect(first).toHaveBeenCalledTimes(1)
    rows.closed(first)
    rows.close()
    expect(first).toHaveBeenCalledTimes(1)
  })

  it("is forgotten once it closed by itself, and only then", () => {
    const rows = createOpenRow()
    const first = vi.fn()
    const second = vi.fn()
    rows.opened(first)
    rows.closed(second)
    rows.closed(first)
    rows.opened(second)
    expect(first).not.toHaveBeenCalled()
  })
})
