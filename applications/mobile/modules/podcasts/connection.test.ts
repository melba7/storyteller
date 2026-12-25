import { describe, expect, it } from "vitest"

import { OFFLINE_LINE, homeSections } from "./connection"

const loaded = {
  empty: false,
  fresh: 3,
  started: 1,
  onPhone: 2,
  topShows: 4,
  queue: 6,
  mightLike: 5,
}

describe("homeSections", () => {
  it("shows everything that has data while connected", () => {
    expect(homeSections({ ...loaded, offline: false })).toEqual({
      offlineLine: null,
      emptyState: false,
      onPhone: false,
      newEpisodes: true,
      continuePlaying: true,
      topShows: true,
      upNext: true,
      mightLike: true,
    })
  })

  it("has what is on the phone and drops the suggestions when offline", () => {
    expect(homeSections({ ...loaded, offline: true })).toEqual({
      offlineLine: OFFLINE_LINE,
      emptyState: false,
      onPhone: true,
      newEpisodes: true,
      continuePlaying: true,
      topShows: true,
      upNext: true,
      mightLike: false,
    })
  })

  it("hides sections with no data", () => {
    const sections = homeSections({
      empty: false,
      fresh: 0,
      started: 0,
      onPhone: 0,
      topShows: 0,
      queue: 0,
      mightLike: 0,
      offline: true,
    })
    expect(sections).toMatchObject({
      onPhone: false,
      newEpisodes: false,
      continuePlaying: false,
      topShows: false,
      upNext: false,
    })
  })

  it("asks for a first show only when connected, with no shows and nothing to like", () => {
    const none = {
      ...loaded,
      empty: true,
      fresh: 0,
      started: 0,
      topShows: 0,
      mightLike: 0,
    }
    expect(homeSections({ ...none, offline: false }).emptyState).toBe(true)
    expect(homeSections({ ...none, offline: true }).emptyState).toBe(false)
    expect(
      homeSections({ ...none, mightLike: 2, offline: false }).emptyState,
    ).toBe(false)
  })
})
