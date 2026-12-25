import { describe, expect, it } from "vitest"

import { type DirectoryEpisode } from "./directory"
import { type StoredEpisode } from "./library"
import { type EpisodeHit } from "./search"
import {
  MINE_FIRST,
  foundEpisodes,
  foundPreview,
  resultLine,
} from "./searchList"

const hit = (id: string, title = `Mine ${id}`, showTitle = "My Show") =>
  ({
    episode: { id, title } as StoredEpisode,
    showTitle,
    showImageUrl: null,
  }) satisfies EpisodeHit

const found = (
  id: string,
  title = `Found ${id}`,
  more: Partial<DirectoryEpisode> = {},
): DirectoryEpisode => ({
  id,
  title,
  showTitle: "Another Show",
  publishedAt: 1_000,
  durationSeconds: 600,
  feedUrl: "https://example.com/feed.xml",
  guid: `guid-${id}`,
  audioUrl: `https://example.com/${id}.mp3`,
  imageUrl: null,
  ...more,
})

const kinds = (items: ReturnType<typeof foundEpisodes>) =>
  items.map((item) => (item.kind === "heading" ? item.title : item.kind))

describe("foundEpisodes", () => {
  it("puts the episodes of the followed shows first, then all others", () => {
    const items = foundEpisodes([hit("a")], [found("1"), found("2")], false)
    expect(kinds(items)).toEqual([
      "From Your Shows",
      "mine",
      "All Episodes",
      "all",
      "all",
    ])
  })

  it("shows the best five of them, and the others when asked", () => {
    const mine = Array.from({ length: 8 }, (_, index) => hit(String(index)))
    const short = foundEpisodes(mine, [], false)
    expect(short.filter((item) => item.kind === "mine")).toHaveLength(
      MINE_FIRST,
    )
    expect(short.at(-1)).toMatchObject({ kind: "more", count: 3 })
    const whole = foundEpisodes(mine, [], true)
    expect(whole.filter((item) => item.kind === "mine")).toHaveLength(8)
    expect(whole.some((item) => item.kind === "more")).toBe(false)
  })

  it("names an episode of a followed show only once", () => {
    const mine = Array.from({ length: 6 }, (_, index) =>
      hit(String(index), `Part ${index}`),
    )
    // The sixth is behind "Show More", and Apple's answer still leaves it out.
    const items = foundEpisodes(
      mine,
      [
        found("1", "PART 5", { showTitle: "My  show" }),
        found("2", "Part 5", { showTitle: "Another Show" }),
      ],
      false,
    )
    expect(
      items.flatMap((item) => (item.kind === "all" ? [item.found.id] : [])),
    ).toEqual(["2"])
  })

  it("has one heading less when only one of the two has answers", () => {
    expect(kinds(foundEpisodes([], [found("1")], false))).toEqual([
      "Episodes",
      "all",
    ])
    expect(foundEpisodes([], [], false)).toEqual([])
  })

  it("draws no line under the last row of a group", () => {
    const items = foundEpisodes(
      [hit("a"), hit("b")],
      [found("1"), found("2")],
      false,
    )
    expect(
      items.flatMap((item) =>
        item.kind === "mine" || item.kind === "all" ? [item.last] : [],
      ),
    ).toEqual([false, true, false, true])
  })

  it("gives every row a key of its own", () => {
    const items = foundEpisodes([hit("1")], [found("1")], false)
    expect(new Set(items.map((item) => item.key)).size).toBe(items.length)
  })
})

describe("foundPreview", () => {
  it("makes an answer of the directory playable with its show's feed", () => {
    const preview = foundPreview(found("1"))
    expect(preview?.episode).toMatchObject({
      title: "Found 1",
      audioUrl: "https://example.com/1.mp3",
      durationSeconds: 600,
    })
    expect(preview?.show.title).toBe("Another Show")
  })

  it("has nothing to play without the sound's address", () => {
    expect(foundPreview(found("1", "One", { audioUrl: null }))).toBeNull()
  })
})

describe("resultLine", () => {
  it("leaves out what is not known", () => {
    expect(resultLine("Another Show", "", "10 min")).toBe(
      "Another Show · 10 min",
    )
  })
})
