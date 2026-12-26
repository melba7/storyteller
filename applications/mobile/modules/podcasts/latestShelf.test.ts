// LOFI-FORK: the podcasts section's "Latest Episodes" shelf tests (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  LATEST_SHELF_CAP,
  gridColumns,
  latestShelfTiles,
  lineBeside,
  peekSize,
  tileLine,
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
  // The width of the content, which `usePageFrame` tells since the redesign.
  it("uses two columns on a phone and more on a wide window", () => {
    expect(gridColumns(361)).toBe(2)
    expect(gridColumns(390)).toBe(2)
    expect(gridColumns(788)).toBeGreaterThan(2)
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

  it("says what is left of a started episode, at the speed it is played with", () => {
    const started = episode("a", {
      publishedAt: NOW - 3 * HOUR,
      durationSeconds: 60 * 60,
      positionSeconds: 20 * 60,
    })
    expect(tileLine(started, NOW)).toBe("3h ago · 40m left")
    expect(tileLine(started, NOW, 2)).toBe("3h ago · 20m left")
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

describe("a tile's line beside its button", () => {
  /** Under a cover of the closed phone, 163 wide there, at the text size of Mo's phone. */
  const beside = (line: string, width = 163 - 36, scale = 1.118) =>
    lineBeside(line, width, scale)

  it("is whole wherever it has room", () => {
    for (const line of [
      "7h ago · 11m",
      "59m ago · 1h 58m",
      "23h ago · 1h 33m",
      "Dec 24 · 1h 48m",
      "19h ago · 35m left",
      "May 28 · 48m left",
    ])
      expect(beside(line)).toBe(line)
    expect(beside("")).toBe("")
  })

  it("leaves out the length where it has none, and never ends in dots", () => {
    expect(beside("Dec 28, 2026 · 1h 48m")).toBe("Dec 28, 2026")
    expect(beside("Dec 24 · 1h 33m left")).toBe("Dec 24")
    // On the open phone a cover is wider.
    expect(beside("Dec 24 · 1h 33m left", 186 - 36)).toBe(
      "Dec 24 · 1h 33m left",
    )
    // Larger letters need more room.
    expect(beside("23h ago · 1h 33m", 127, 1.4)).toBe("23h ago")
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

describe("the preview card", () => {
  const long = "word ".repeat(100)

  it("is tall enough for the notes, and shorter without them", () => {
    const withNotes = peekSize(long, long)
    const without = peekSize(long, null)
    // 16 + 64 picture + 12 + 4 x 24 title + 6 + 6 x 22 notes + 16 = 342 at Mo's text size.
    expect(withNotes.height).toBeGreaterThanOrEqual(342)
    // The same without the notes and their gap is 204.
    expect(without.height).toBeGreaterThanOrEqual(204)
    expect(without.height).toBeLessThan(withNotes.height)
    expect(without.width).toBe(withNotes.width)
  })

  it("has no empty half under a short title and short notes", () => {
    const short = peekSize("The stove", `<p>${"x".repeat(60)}</p>`)
    // The picture's row, one line of title and two of notes.
    expect(short.height).toBe(108 + 26 + 6 + 2 * 24)
    expect(short.height).toBeLessThan(peekSize(long, long).height)
  })

  it("keeps no room for notes that hold no words", () => {
    const none = peekSize("The stove", null)
    expect(peekSize("The stove", "<p> </p>")).toEqual(none)
    expect(peekSize("The stove", "<p>Hello</p>").height).toBeGreaterThan(
      none.height,
    )
  })
})
