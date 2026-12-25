import { describe, expect, it } from "vitest"

import { type HomeData, OFFLINE_LINE, homeSections } from "./connection"

const loaded: Omit<HomeData, "offline"> = {
  loading: false,
  empty: false,
  queueRead: true,
  fresh: 3,
  started: 1,
  onPhone: 2,
  topShows: 4,
  queue: 6,
  mightLike: 5,
}

const nothing: Omit<HomeData, "offline"> = {
  ...loaded,
  fresh: 0,
  started: 0,
  onPhone: 0,
  topShows: 0,
  queue: 0,
  mightLike: 0,
}

describe("homeSections", () => {
  it("begins with Up Next and has no newest episodes beside it", () => {
    expect(homeSections({ ...loaded, offline: false })).toEqual({
      offlineLine: null,
      emptyState: false,
      onPhone: false,
      upNext: true,
      latest: false,
      continuePlaying: true,
      topShows: true,
      mightLike: true,
    })
  })

  it("has the newest episodes only while nothing is queued", () => {
    expect(homeSections({ ...loaded, queue: 0, offline: false })).toMatchObject(
      { upNext: false, latest: true },
    )
    expect(
      homeSections({ ...loaded, queue: 0, fresh: 0, offline: false }),
    ).toMatchObject({ upNext: false, latest: false })
  })

  it("has what is on the phone and drops the suggestions when offline", () => {
    expect(homeSections({ ...loaded, offline: true })).toEqual({
      offlineLine: OFFLINE_LINE,
      emptyState: false,
      onPhone: true,
      upNext: true,
      latest: false,
      continuePlaying: true,
      topShows: true,
      mightLike: false,
    })
  })

  it("hides sections with no data", () => {
    expect(homeSections({ ...nothing, offline: true })).toMatchObject({
      onPhone: false,
      upNext: false,
      latest: false,
      continuePlaying: false,
      topShows: false,
    })
  })

  it("keeps the places of its shelves while the library is read", () => {
    // The queue is known at once, so its cards stand there before the library's own shelves.
    const waiting = { ...nothing, loading: true, offline: false }
    expect(homeSections({ ...waiting, queue: 2 })).toMatchObject({
      upNext: true,
      latest: false,
      continuePlaying: true,
      topShows: true,
    })
    expect(homeSections(waiting)).toMatchObject({ upNext: false, latest: true })
  })

  it("takes a queue that is not read yet for one that has episodes", () => {
    const waiting = { ...loaded, queue: 0, queueRead: false, offline: false }
    expect(homeSections(waiting)).toMatchObject({ upNext: true, latest: false })
    // Without a show there is most likely nothing queued either.
    const none = { ...nothing, empty: true, queueRead: false, offline: false }
    expect(homeSections(none)).toMatchObject({
      upNext: false,
      emptyState: true,
    })
  })

  it("asks for a first show only when connected, with nothing at all to show", () => {
    const none = { ...nothing, empty: true }
    expect(homeSections({ ...none, offline: false }).emptyState).toBe(true)
    expect(homeSections({ ...none, offline: true }).emptyState).toBe(false)
    expect(
      homeSections({ ...none, mightLike: 2, offline: false }).emptyState,
    ).toBe(false)
    // An episode of a show that is not followed can be queued too.
    expect(homeSections({ ...none, queue: 1, offline: false }).emptyState).toBe(
      false,
    )
  })
})
