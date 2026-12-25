// LOFI-FORK: how the Library and the lists behind it look (milestone N4 of
// docs/MODERN-LOOK-2-DESIGN.md; see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { HOOKS, SCREENS } from "./lookRules"

const code = (name: string) =>
  SCREENS.get(join("podcasts", `${name}.tsx`)) ?? ""

const FILES = [
  "ArrangeShows",
  "BookmarkRow",
  "Bookmarks",
  "Downloads",
  "EpisodeListScreen",
  "History",
  "Library",
  "LibraryRow",
  "LibraryShows",
  "ListState",
  "ManualPlaylist",
  "PlaylistEditor",
  "PlaylistFields",
  "PlaylistPage",
  "PlaylistScreen",
  "PodcastsHome",
  "UpNext",
]

describe("the Library and its lists", () => {
  it("say that a page is missing or failed with more than a bare line", () => {
    for (const name of FILES) {
      expect(code(name), name).not.toBe("")
      expect(code(name), name).not.toMatch(/px-8 py-12 text-center/)
    }
  })

  it("keep the Library's links in Mo's order, without a box around them", () => {
    const links = HOOKS.get(join("podcasts", "useLibraryLinks.ts")) ?? ""
    const titles = [
      ...links.matchAll(/^ +title: (?:"([^"]+)"|playlist\.title)/gm),
    ]
      .map(([, title]) => title ?? "the playlists")
      .filter((title) => !/rules|myself/i.test(title))
    expect(titles).toEqual([
      "Shows",
      "Saved",
      "Downloaded",
      "Latest Episodes",
      "Up Next",
      "the playlists",
      "New Playlist",
      "History",
      "Bookmarks",
    ])
    for (const name of ["Library", "LibraryLinks", "LibraryPane"]) {
      expect(code(name), name).not.toBe("")
      expect(code(name), name).not.toMatch(/overflow-hidden|bg-secondary/)
    }
  })

  it("draw every list of episodes with the one row", () => {
    for (const name of ["Downloads", "EpisodeListScreen", "UpNext"])
      expect(code(name), name).toMatch(/<EpisodeRow\b/)
  })

  it("let the rows give way under a finger", () => {
    for (const name of [
      "LibraryRow",
      "LibraryShows",
      "ManualPlaylist",
      "PlaylistFields",
      "UpNextRow",
    ])
      expect(code(name), name).toMatch(/<PressableScale\s+size="row"/)
  })

  it("keep the rows of the new look still, as Apple's are", () => {
    for (const name of ["BookmarkRow", "EpisodeRow", "QueueRowSwipe"])
      expect(code(name), name).not.toMatch(/PressableScale|active:/)
  })
})
