// LOFI-FORK: the podcasts section's episode rows (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { type MenuFacts, menuLayout } from "./episodeMenuModel"
import {
  SWIPE_BUTTON_WIDTH,
  createOpenRow,
  fullChanged,
  fullSwipeDistance,
  rowActions,
  swipedSide,
} from "./rowSwipe"

describe("how far a row is swiped", () => {
  it("opens the button first, and does it from the middle of the row on", () => {
    expect(swipedSide(SWIPE_BUTTON_WIDTH, 370)).toBeNull()
    expect(swipedSide(184, 370)).toBeNull()
    expect(swipedSide(185, 370)).toBe("right")
    expect(swipedSide(-184, 370)).toBeNull()
    expect(swipedSide(-185, 370)).toBe("left")
  })

  it("never does it before the whole button is out, on a narrow row either", () => {
    expect(fullSwipeDistance(100)).toBeGreaterThan(SWIPE_BUTTON_WIDTH)
  })

  it("does nothing for a row whose width is not known yet", () => {
    expect(swipedSide(300, 0)).toBeNull()
  })
})

describe("what a row can do", () => {
  const sides = (facts: Partial<MenuFacts>) =>
    rowActions(
      menuLayout({
        starred: false,
        played: false,
        archived: false,
        queued: false,
        preview: false,
        download: null,
        ...facts,
      }),
    ).map((action) => [action.side, action.title])
  const download = {
    title: "Download",
    destructive: false,
    icon: "arrow.down.circle",
  }

  it("removes the download in Downloaded, or ends one that still runs", () => {
    const remove = {
      title: "Remove Download",
      destructive: true,
      icon: "trash",
    }
    expect(sides({ downloads: true, download: remove })).toEqual([
      ["right", "Play Next"],
      ["left", "Remove Download"],
    ])
    // An added file is its only copy, so there the row has the swipes of any other list.
    expect(sides({ downloads: true })).toEqual([
      ["right", "Play Next"],
      ["left", "Mark as Played"],
    ])
  })

  it("plays the episode next or changes its played mark", () => {
    expect(sides({ download })).toEqual([
      ["right", "Play Next"],
      ["left", "Mark as Played"],
    ])
    expect(sides({ played: true, download })).toEqual([
      ["right", "Play Next"],
      ["left", "Mark as Unplayed"],
    ])
  })

  it("has no played mark for an episode that is not in the library", () => {
    expect(sides({ preview: true })).toEqual([["right", "Play Next"]])
  })

  it("downloads or removes an episode in Up Next", () => {
    expect(sides({ upNext: true, download })).toEqual([
      ["right", "Download"],
      ["left", "Remove from Up Next"],
    ])
    expect(sides({ upNext: true })).toEqual([["left", "Remove from Up Next"]])
  })

  it("plays an episode of a playlist next or takes it out", () => {
    const row: [string, string][] = [
      ["right", "Play Next"],
      ["left", "Remove from Playlist"],
    ]
    expect(sides({ playlist: true, download })).toEqual(row)
    expect(sides({ playlist: true, preview: true })).toEqual(row)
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

describe("a button that is drawn while its row is pulled", () => {
  it("counts a pull that is already past the middle at its first look", () => {
    expect(fullChanged(true, null)).toBe(true)
    expect(fullChanged(false, null)).toBe(false)
  })

  it("says only what changes after that", () => {
    expect(fullChanged(true, true)).toBe(false)
    expect(fullChanged(false, true)).toBe(true)
    expect(fullChanged(true, false)).toBe(true)
    expect(fullChanged(false, false)).toBe(false)
  })
})
