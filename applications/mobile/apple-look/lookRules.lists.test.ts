// LOFI-FORK: how the Library and the lists behind it look (milestone N4 of
// docs/MODERN-LOOK-2-DESIGN.md; see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS } from "./lookRules"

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
  "ManualPlaylist",
  "PlaylistEditor",
  "PlaylistFields",
  "PlaylistPage",
  "PlaylistScreen",
  "UpNext",
]

describe("the Library and its lists", () => {
  it("say that a page is missing or failed with more than a bare line", () => {
    for (const name of FILES) {
      expect(code(name), name).not.toBe("")
      expect(code(name), name).not.toMatch(/px-8 py-12 text-center/)
    }
  })

  it("keep the Library's rooms in one card", () => {
    expect(code("Library")).toMatch(
      /bg-secondary overflow-hidden rounded-3xl[\s\S]*title="Shows"[\s\S]*title="Bookmarks"/,
    )
  })

  it("let the rows give way under a finger", () => {
    for (const name of [
      "Downloads",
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
