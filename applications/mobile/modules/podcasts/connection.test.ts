import { describe, expect, it } from "vitest"

import { OFFLINE_LINE, homeSections } from "./connection"

const loaded = {
  empty: false,
  shelf: 3,
  onPhone: 2,
  topShows: 4,
  mightLike: 5,
}

describe("homeSections", () => {
  it("shows everything that has data while connected", () => {
    expect(homeSections({ ...loaded, offline: false })).toEqual({
      offlineLine: null,
      emptyState: false,
      upNext: true,
      onPhone: false,
      topShows: true,
      mightLike: true,
      charts: true,
    })
  })

  it("leads with what is on the phone and drops online-only sections when offline", () => {
    expect(homeSections({ ...loaded, offline: true })).toEqual({
      offlineLine: OFFLINE_LINE,
      emptyState: false,
      upNext: true,
      onPhone: true,
      topShows: true,
      mightLike: false,
      charts: false,
    })
  })

  it("hides sections with no data", () => {
    const sections = homeSections({
      empty: false,
      shelf: 0,
      onPhone: 0,
      topShows: 0,
      mightLike: 0,
      offline: true,
    })
    expect(sections.upNext).toBe(false)
    expect(sections.onPhone).toBe(false)
    expect(sections.topShows).toBe(false)
  })

  it("asks for a first show only when connected, with no shows and nothing to like", () => {
    const none = { ...loaded, empty: true, shelf: 0, topShows: 0, mightLike: 0 }
    expect(homeSections({ ...none, offline: false }).emptyState).toBe(true)
    expect(homeSections({ ...none, offline: true }).emptyState).toBe(false)
    expect(
      homeSections({ ...none, mightLike: 2, offline: false }).emptyState,
    ).toBe(false)
  })
})
