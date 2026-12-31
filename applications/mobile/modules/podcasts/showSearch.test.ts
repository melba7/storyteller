// LOFI-FORK: the podcasts section's search on a show's page (see FORK.md).
import { describe, expect, it } from "vitest"

import type { SpokenEpisodeMatch } from "./index"
import { showIndex } from "./searchIndex"
import { rankShowSearch, spokenScore } from "./showSearch"

const episode = (id: string, title: string, notes = "") => ({
  id,
  title,
  notes,
})

const said = (
  episodeId: string,
  phrase: boolean,
  lines: number,
): SpokenEpisodeMatch => ({
  episodeId,
  phrase,
  lines,
  hits: [{ episodeId, seconds: 60, text: "x", before: "", after: "" }],
})

describe("spokenScore", () => {
  it("is higher for a phrase than for the words apart, and grows with the lines", () => {
    expect(spokenScore(said("a", true, 1))).toBeGreaterThan(
      spokenScore(said("a", false, 1)),
    )
    expect(spokenScore(said("a", false, 10))).toBeGreaterThan(
      spokenScore(said("a", false, 2)),
    )
    // It stops growing at some point, so a long episode does not beat a title.
    expect(spokenScore(said("a", true, 500))).toBe(
      spokenScore(said("a", true, 50)),
    )
  })
})

describe("rankShowSearch", async () => {
  // The newest first, as the show's page has them.
  const page = await showIndex([
    episode("notes", "Episode 2000", "With Elon Musk talking cars"),
    episode("nothing", "Bob Dylan", "music talk"),
    episode("spoken-only", "Episode 1999"),
    episode("new-title", "Elon Musk"),
    episode("typo", "Elom Musk interview"),
    episode("old-title", "Elon Musk returns"),
  ])

  it("finds nothing for nothing typed", () => {
    expect(rankShowSearch("  ", page, [])).toEqual([])
  })

  it("puts the best match first: the title, then the notes, then typos", () => {
    const ranked = rankShowSearch("elon musk", page, []).map((hit) => hit.id)
    expect(ranked).toEqual(["new-title", "old-title", "typo", "notes"])
  })

  it("an exact title beats a longer one with the same words", () => {
    const ranked = rankShowSearch("elon musk", page, []).map((hit) => hit.id)
    expect(ranked.indexOf("new-title")).toBeLessThan(
      ranked.indexOf("old-title"),
    )
  })

  it("adds episodes where the words are only said, after the titles (typos too), before notes", () => {
    const ranked = rankShowSearch("elon musk", page, [
      said("spoken-only", true, 3),
    ])
    expect(ranked.map((hit) => hit.id)).toEqual([
      "new-title",
      "old-title",
      "typo",
      "spoken-only",
      "notes",
    ])
    expect(ranked.find((hit) => hit.id === "spoken-only")?.spoken?.lines).toBe(
      3,
    )
  })

  it("lifts an episode whose title and transcript both match", () => {
    const ranked = rankShowSearch("elon musk", page, [
      said("old-title", true, 20),
    ]).map((hit) => hit.id)
    expect(ranked[0]).toBe("old-title")
  })

  it("ranks the episode where it is said more often higher", () => {
    const ranked = rankShowSearch("tesla", page, [
      said("notes", false, 2),
      said("nothing", false, 12),
    ]).map((hit) => hit.id)
    expect(ranked).toEqual(["nothing", "notes"])
  })

  it("leaves out transcript matches of episodes not on the page", () => {
    expect(rankShowSearch("tesla", page, [said("elsewhere", true, 9)])).toEqual(
      [],
    )
  })

  it("breaks a tie by the newest episode, which stands first", async () => {
    const tie = await showIndex([
      episode("b", "Space talk"),
      episode("a", "Space talk"),
    ])
    expect(rankShowSearch("space", tie, []).map((hit) => hit.id)).toEqual([
      "b",
      "a",
    ])
  })

  it("uses related words, for less than the typed ones", async () => {
    const index = await showIndex([
      episode("auto", "Automobile news"),
      episode("car", "Car news"),
    ])
    const ranked = rankShowSearch("car", index, [], [["automobile"]]).map(
      (hit) => hit.id,
    )
    expect(ranked).toEqual(["car", "auto"])
  })
})
