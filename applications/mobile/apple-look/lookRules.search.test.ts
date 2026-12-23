// LOFI-FORK: how Search and the category pages look (see FORK.md and
// docs/MODERN-LOOK-2-DESIGN.md, N2).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS, filesWith } from "./lookRules"

const FILES = [
  "Search",
  "SearchShows",
  "SearchEpisodes",
  "SpokenResults",
  "CategoryTiles",
  "CategoryChart",
].map((name) => join("podcasts", `${name}.tsx`))

describe("Podcasts Search", () => {
  it("has the Books and Podcasts switch", () => {
    expect(filesWith(/<SectionSwitch current="podcasts"/)).toContain(FILES[0])
  })

  it("has no row with the small corners of before", () => {
    const old = filesWith(/<Pressable\b[^<]*?rounded-md/)
    expect(FILES.filter((path) => old.includes(path))).toEqual([])
    // A renamed file must not pass by not being there.
    expect(FILES.filter((path) => !SCREENS.has(path))).toEqual([])
  })
})
