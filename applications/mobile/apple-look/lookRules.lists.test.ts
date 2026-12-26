// LOFI-FORK: how the Library and the lists behind it look (milestone N4 of
// docs/MODERN-LOOK-2-DESIGN.md; see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { HOOKS, SCREENS, filesWith } from "./lookRules"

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
  "PlaylistEntryRow",
  "PlaylistFields",
  "PlaylistForm",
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
    // The playlists have a heading of their own, whose "+" makes a new one.
    expect(titles).toEqual([
      "Shows",
      "Saved",
      "Downloaded",
      "Latest Episodes",
      "Up Next",
      "History",
      "Bookmarks",
      "the playlists",
    ])
    for (const name of ["Library", "LibraryLinks", "LibraryPane"]) {
      expect(code(name), name).not.toBe("")
      expect(code(name), name).not.toMatch(/overflow-hidden|bg-secondary/)
    }
  })

  it("head what follows the Library's links in one way, in both halves", () => {
    const heads = (path: string) =>
      [
        ...(SCREENS.get(path) ?? "").matchAll(
          /<LibraryHeading\s+title="([^"]+)"/g,
        ),
      ].map(([, title]) => title)
    expect(heads(join("podcasts", "LibraryPane.tsx"))).toEqual(["Playlists"])
    expect(heads(join("podcasts", "Library.tsx"))).toEqual(["Recently Updated"])
    expect(heads(join("apple-look", "books", "BooksLibrary.tsx"))).toEqual([
      "Collections",
      "All Books",
    ])
  })

  it("give the half beside the links a heading, and no second title", () => {
    expect(code("Library")).toMatch(
      /<PageTitle account heading>\s+Recently Updated\s+<\/PageTitle>/,
    )
  })

  it("let the books fill the open phone, six covers beside each other", () => {
    expect(filesWith(/<BooksGrid\b/, /<Halves\b/)).toEqual([])
  })

  it("begin in one way: quiet lines of one size, then the pill at the page's side", () => {
    const head = code("ListHead")
    expect(head.match(/<Text\b/g)).toHaveLength(2)
    expect(head.match(/variant="second"/g)).toHaveLength(2)
    expect(head.indexOf("{children}")).toBeLessThan(head.indexOf("<MainPill"))
    // Up Next's second line, what is ready for the ride, is one of them.
    expect(code("UpNext")).toMatch(
      /<ReadyLine ready=\{ready\} variant="second" \/>/,
    )
    // It keeps its place until the downloads are read, so nothing under it moves.
    expect(code("UpNext")).toMatch(/\{first \|\| ready\.line !== "" \? \(/)
    expect(code("ReadyBar")).toMatch(
      /if \(line === ""\) \{\s+return \(\s+<Text variant=\{variant\} accessible=\{false\}>/,
    )
    // Nothing stands beside the pill, so Play is at the same place on every list.
    expect(head).not.toMatch(/picture/)
    for (const name of ["Downloads", "EpisodeListScreen", "ManualPlaylist"]) {
      expect(code(name), name).toMatch(/<ListHead\b/)
      expect(code(name), name).not.toMatch(/picture=|<MainPill/)
    }
  })

  it("keep 16 between the line of facts and the first cover", () => {
    // The head has 8 under it; a row of Shows as a list has 8 over its cover, one of Bookmarks 4.
    expect(code("ListHead")).toMatch(/<View className="pb-2">/)
    expect(code("PodcastsHome")).toMatch(/isList \? 0 : SPACE\.underFacts - 8/)
    expect(code("Bookmarks")).toMatch(/<View className="pb-1">\s+<ListHead\b/)
  })

  it("have the same room under a heading that stands between rows", () => {
    for (const name of ["EpisodeListScreen", "ShowEpisodes", "UpNext"])
      expect(code(name), name).toMatch(
        /<Text\s+variant="heading"\s+className="(?:pt-\d )?pb-1"/,
      )
  })

  it("draw every list of episodes with the one row", () => {
    for (const name of ["Downloads", "EpisodeListScreen", "UpNext"])
      expect(code(name), name).toMatch(/<EpisodeRow\b/)
  })

  it("answer a finger on a row in the one way", () => {
    for (const name of ["LibraryRow", "LibraryShows", "PlaylistFields"])
      expect(code(name), name).toMatch(/<PressableScale\s+size="row"/)
    // Up Next and the playlists that Mo fills have the same two swipes and the same held menu.
    expect(code("UpNext")).toMatch(/<QueueRowSwipe\b/)
    expect(code("PlaylistEntryRow")).toMatch(/<PlaylistRowSwipe\b/)
    for (const name of FILES) expect(code(name), name).not.toMatch(/Swipeable/)
  })

  it("keep the rows of the new look still, as Apple's are", () => {
    for (const name of ["BookmarkRow", "EpisodeRow", "QueueRowSwipe"])
      expect(code(name), name).not.toMatch(/PressableScale|active:/)
  })

  it("open a show's menu from every tile that is held", () => {
    for (const name of ["LibraryShows", "RecentlyUpdated"])
      expect(code(name), name).toMatch(/<ShowMenu\b/)
  })
})
