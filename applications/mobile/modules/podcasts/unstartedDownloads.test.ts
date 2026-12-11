// LOFI-FORK: the podcasts section's automatic downloads and clean-up (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  KEEP_UNSTARTED_PER_SHOW,
  type AutomaticDownload,
  unstartedToDelete,
} from "./unstartedDownloads"

const dl = (
  id: string,
  showId: string,
  publishedAt: number | null,
  more: Partial<AutomaticDownload> = {},
): AutomaticDownload => ({
  id,
  showId,
  publishedAt,
  automatic: true,
  started: false,
  ...more,
})

const none = new Set<string>()

describe("unstartedToDelete", () => {
  it("keeps each show's newest 2 unstarted automatic downloads and deletes the older ones", () => {
    expect(KEEP_UNSTARTED_PER_SHOW).toBe(2)
    const ids = unstartedToDelete(
      [
        dl("a1", "A", 100),
        dl("a4", "A", 400),
        dl("a2", "A", 200),
        dl("a3", "A", 300),
        dl("b1", "B", 50),
        dl("b2", "B", 60),
      ],
      null,
      none,
    )
    expect(ids.sort()).toEqual(["a1", "a2"])
  })

  it("never deletes a download the listener asked for, and does not count it", () => {
    const ids = unstartedToDelete(
      [
        dl("mine", "A", 500, { automatic: false }),
        dl("a3", "A", 300),
        dl("a2", "A", 200),
        dl("a1", "A", 100),
        dl("old-mine", "A", 10, { automatic: false }),
      ],
      null,
      none,
    )
    expect(ids).toEqual(["a1"])
  })

  it("never deletes a started or played one, and does not count it", () => {
    const ids = unstartedToDelete(
      [
        dl("a4", "A", 400, { started: true }),
        dl("a3", "A", 300),
        dl("a2", "A", 200),
        dl("a1", "A", 100, { started: true }),
        dl("a0", "A", 50),
      ],
      null,
      none,
    )
    expect(ids).toEqual(["a0"])
  })

  it("never deletes the loaded episode or one that is kept, but they still count", () => {
    const episodes = [
      dl("a4", "A", 400),
      dl("a3", "A", 300),
      dl("a2", "A", 200),
      dl("a1", "A", 100),
    ]
    expect(unstartedToDelete(episodes, "a2", new Set(["a1"]))).toEqual([])
    // A kept one among the newest still takes one of the two places.
    expect(unstartedToDelete(episodes, "a4", none).sort()).toEqual(["a1", "a2"])
  })

  it("counts an undated episode as the oldest", () => {
    const ids = unstartedToDelete(
      [dl("x", "A", null), dl("a2", "A", 200), dl("a1", "A", 100)],
      null,
      none,
    )
    expect(ids).toEqual(["x"])
  })

  it("leaves the listener's own files alone", () => {
    const ids = unstartedToDelete(
      [dl("a3", "A", 300), dl("a2", "A", 200), dl("file-song", "A", 100)],
      null,
      none,
    )
    expect(ids).toEqual([])
  })

  it("has nothing to delete with nothing on the phone", () => {
    expect(unstartedToDelete([], null, none)).toEqual([])
  })
})
