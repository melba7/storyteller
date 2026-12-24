// LOFI-FORK: the podcasts section's search on a show's page (see FORK.md).
import { describe, expect, it } from "vitest"

import { makeDoc } from "./fuzzySearch"
import type { SpokenEpisodeMatch } from "./index"
import { rankShowSearch, showDoc, spokenScore } from "./showSearch"

const doc = (id: string, title: string, notes = "", publishedAt = 0) =>
  showDoc({ id, title, notes, publishedAt })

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

describe("showDoc", () => {
  it("leaves out the show's name, which every episode of the page shares", () => {
    expect(doc("a", "Elon Musk", "notes here").show).toEqual([])
    expect(doc("a", "Elon Musk").title).toEqual(
      makeDoc({
        id: "a",
        title: "Elon Musk",
        showTitle: "",
        notes: "",
        publishedAt: 0,
      }).title,
    )
  })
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

describe("rankShowSearch", () => {
  const docs = [
    doc("old-title", "Elon Musk returns", "", 1),
    doc("new-title", "Elon Musk", "", 5),
    doc("notes", "Episode 2000", "With Elon Musk talking cars", 9),
    doc("typo", "Elom Musk interview", "", 3),
    doc("nothing", "Bob Dylan", "music talk", 8),
    doc("spoken-only", "Episode 1999", "", 7),
  ]

  it("finds nothing for nothing typed", () => {
    expect(rankShowSearch("  ", docs, [])).toEqual([])
  })

  it("puts the best match first: the title, then the notes, then typos", () => {
    const ranked = rankShowSearch("elon musk", docs, []).map((hit) => hit.id)
    expect(ranked).toEqual(["new-title", "old-title", "typo", "notes"])
  })

  it("an exact title beats a longer one with the same words", () => {
    const ranked = rankShowSearch("elon musk", docs, []).map((hit) => hit.id)
    expect(ranked.indexOf("new-title")).toBeLessThan(
      ranked.indexOf("old-title"),
    )
  })

  it("adds episodes where the words are only said, after the titles (typos too), before notes", () => {
    const ranked = rankShowSearch("elon musk", docs, [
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
    const ranked = rankShowSearch("elon musk", docs, [
      said("old-title", true, 20),
    ]).map((hit) => hit.id)
    expect(ranked[0]).toBe("old-title")
  })

  it("ranks the episode where it is said more often higher", () => {
    const ranked = rankShowSearch("tesla", docs, [
      said("notes", false, 2),
      said("nothing", false, 12),
    ]).map((hit) => hit.id)
    expect(ranked).toEqual(["nothing", "notes"])
  })

  it("leaves out transcript matches of episodes not on the page", () => {
    expect(rankShowSearch("tesla", docs, [said("elsewhere", true, 9)])).toEqual(
      [],
    )
  })

  it("breaks a tie by the newest episode", () => {
    const tie = [doc("a", "Space talk", "", 1), doc("b", "Space talk", "", 2)]
    expect(rankShowSearch("space", tie, []).map((hit) => hit.id)).toEqual([
      "b",
      "a",
    ])
  })

  it("uses related words, for less than the typed ones", () => {
    const ranked = rankShowSearch(
      "car",
      [doc("auto", "Automobile news", "", 1), doc("car", "Car news", "", 0)],
      [],
      [["automobile"]],
    ).map((hit) => hit.id)
    expect(ranked).toEqual(["car", "auto"])
  })
})
