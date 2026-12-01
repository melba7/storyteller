// LOFI-FORK: the podcasts section's "Latest Episodes" shelf tests (see FORK.md).
import { describe, expect, it } from "vitest"

import { LATEST_SHELF_CAP, latestShelfTiles } from "./latestShelf"
import { type Show, type StoredEpisode } from "./library"

const HOUR = 60 * 60 * 1000
const NOW = 1_000 * HOUR

function episode(
  id: string,
  overrides: Partial<StoredEpisode> = {},
): StoredEpisode {
  return {
    id,
    showId: "s",
    title: `Episode ${id}`,
    publishedAt: NOW - HOUR,
    imageUrl: null,
    ...overrides,
  } as StoredEpisode
}

const show = (overrides: Partial<Show> = {}): Show =>
  ({
    id: "s",
    title: "Show Name",
    imageUrl: "https://x.test/show.jpg",
    ...overrides,
  }) as Show

describe("latestShelfTiles", () => {
  it("puts the newest first whatever the input order", () => {
    const episodes = [
      episode("b", { publishedAt: NOW - 5 * HOUR }),
      episode("c", { publishedAt: NOW - 1 * HOUR }),
      episode("a", { publishedAt: NOW - 9 * HOUR }),
    ]
    const ids = latestShelfTiles(episodes, [show()], NOW).map(
      (t) => t.episodeId,
    )
    expect(ids).toEqual(["c", "b", "a"])
  })

  it("does not reorder the input", () => {
    const episodes = [
      episode("a", { publishedAt: NOW - 9 * HOUR }),
      episode("b", { publishedAt: NOW - 1 * HOUR }),
    ]
    latestShelfTiles(episodes, [show()], NOW)
    expect(episodes.map((e) => e.id)).toEqual(["a", "b"])
  })

  it("holds 20 by default and the given cap otherwise", () => {
    const episodes = Array.from({ length: 30 }, (_, i) =>
      episode(`e${i}`, { publishedAt: NOW - i * HOUR }),
    )
    expect(LATEST_SHELF_CAP).toBe(20)
    expect(latestShelfTiles(episodes, [show()], NOW)).toHaveLength(20)
    expect(latestShelfTiles(episodes, [show()], NOW, 5)).toHaveLength(5)
  })

  it("is empty with no episodes", () => {
    expect(latestShelfTiles([], [show()], NOW)).toEqual([])
  })

  it("drops episodes without a date", () => {
    const episodes = [episode("a", { publishedAt: null }), episode("b")]
    expect(latestShelfTiles(episodes, [show()], NOW).map((t) => t.key)).toEqual(
      ["b"],
    )
  })

  it("uses the episode's art, then the show's, then none", () => {
    const own = episode("a", { imageUrl: "https://x.test/ep.jpg" })
    expect(latestShelfTiles([own], [show()], NOW)[0]?.imageUrl).toBe(
      "https://x.test/ep.jpg",
    )
    expect(latestShelfTiles([episode("a")], [show()], NOW)[0]?.imageUrl).toBe(
      "https://x.test/show.jpg",
    )
    expect(
      latestShelfTiles([episode("a")], [show({ imageUrl: null })], NOW)[0]
        ?.imageUrl,
    ).toBeNull()
    expect(latestShelfTiles([episode("a")], [], NOW)[0]?.imageUrl).toBeNull()
  })

  it("captions with the age and the show, or the age alone", () => {
    const e = episode("a", { publishedAt: NOW - 17 * HOUR })
    expect(latestShelfTiles([e], [show()], NOW)[0]?.caption).toBe(
      "17h ago · Show Name",
    )
    expect(latestShelfTiles([e], [], NOW)[0]?.caption).toBe("17h ago")
  })

  it("keys each tile by its episode id and shows the episode title", () => {
    const tile = latestShelfTiles([episode("a")], [show()], NOW)[0]
    expect(tile?.key).toBe("a")
    expect(tile?.episodeId).toBe("a")
    expect(tile?.title).toBe("Episode a")
  })
})
