// LOFI-FORK: the podcasts section's "Latest Episodes" shelf tests (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  LATEST_SHELF_CAP,
  gridColumns,
  gridTileSize,
  latestShelfTiles,
  peekSize,
  tileActions,
  tilePreview,
} from "./latestShelf"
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

  it("holds 30 by default and the given cap otherwise", () => {
    const episodes = Array.from({ length: 40 }, (_, i) =>
      episode(`e${i}`, { publishedAt: NOW - i * HOUR }),
    )
    expect(LATEST_SHELF_CAP).toBe(30)
    expect(latestShelfTiles(episodes, [show()], NOW)).toHaveLength(30)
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

  it("keys each tile by its episode id and shows the episode title", () => {
    const tile = latestShelfTiles([episode("a")], [show()], NOW)[0]
    expect(tile?.key).toBe("a")
    expect(tile?.episodeId).toBe("a")
    expect(tile?.title).toBe("Episode a")
  })
})

describe("grid sizes", () => {
  it("uses two columns on a phone and more on a wide window", () => {
    expect(gridColumns(393)).toBe(2)
    expect(gridColumns(430)).toBe(2)
    expect(gridColumns(820)).toBeGreaterThan(2)
  })

  it("sizes a tile from the width, the gutters and the column gaps", () => {
    expect(gridTileSize(393, 2)).toBe(174)
  })
})

describe("tile facts", () => {
  it("builds the eyebrow from the age and the length, dropping a missing length", () => {
    const e = episode("a", {
      publishedAt: NOW - 17 * HOUR,
      durationSeconds: 42 * 60,
    })
    const tile = latestShelfTiles([e], [show()], NOW)[0]
    expect(tile?.eyebrow).toBe("17h ago · 42m")
    expect(tile?.showTitle).toBe("Show Name")
    const none = episode("b", { publishedAt: NOW - 17 * HOUR })
    expect(latestShelfTiles([none], [show()], NOW)[0]?.eyebrow).toBe("17h ago")
  })

  it("carries the episode and show and whether it was played", () => {
    const e = episode("a", { played: true })
    const tile = latestShelfTiles([e], [show()], NOW)[0]
    expect(tile?.episode).toBe(e)
    expect(tile?.show?.id).toBe("s")
    expect(tile?.played).toBe(true)
    expect(latestShelfTiles([e], [], NOW)[0]?.showTitle).toBe("")
  })
})

describe("tilePreview", () => {
  it("keeps a 120 character title whole", () => {
    const title = "x".repeat(120)
    const p = tilePreview(episode("a", { title }), show(), NOW)
    expect(p.title).toBe(title)
  })

  it("strips the HTML from the notes", () => {
    const p = tilePreview(
      episode("a", { notes: "<p>Hello <b>there</b> &amp; you</p>" }),
      show(),
      NOW,
    )
    expect(p.snippet).toBe("Hello there & you")
  })

  it("cuts a long snippet at a word boundary with an ellipsis", () => {
    const words = Array.from({ length: 200 }, () => "word").join(" ")
    const p = tilePreview(episode("a", { notes: words }), show(), NOW)
    expect(p.snippet.endsWith("…")).toBe(true)
    expect(p.snippet.length).toBeLessThanOrEqual(281)
    expect(p.snippet.slice(0, -1).endsWith("word")).toBe(true)
  })

  it("is empty without notes and has no show title for an unknown show", () => {
    const p = tilePreview(episode("a"), null, NOW)
    expect(p.snippet).toBe("")
    expect(p.showTitle).toBe("")
  })
})

describe("peekSize", () => {
  it("is tall enough for the notes, and shorter without them", () => {
    const base = { title: "T", showTitle: "S", meta: "1h ago" }
    const withNotes = peekSize({ ...base, snippet: "Some notes" })
    const without = peekSize({ ...base, snippet: "" })
    // 16 + 72 art + 12 + 4 x 24 title + 8 + 6 x 20 notes + 16 = 340 at the usual text size.
    expect(withNotes.height).toBeGreaterThanOrEqual(340)
    // The same without the notes and their gap is 212.
    expect(without.height).toBeGreaterThanOrEqual(212)
    expect(without.height).toBeLessThan(withNotes.height)
    expect(without.width).toBe(withNotes.width)
  })
})

describe("tileActions", () => {
  it("lists the actions in order", () => {
    expect(tileActions({ starred: false }).map((a) => a.id)).toEqual([
      "play",
      "next",
      "last",
      "save",
      "episode",
      "show",
    ])
  })

  it("flips Save to Unsave", () => {
    const save = (starred: boolean) =>
      tileActions({ starred }).find((a) => a.id === "save")
    expect(save(false)?.title).toBe("Save")
    expect(save(true)?.title).toBe("Unsave")
    expect(save(true)?.icon).toBe("bookmark.fill")
  })
})
