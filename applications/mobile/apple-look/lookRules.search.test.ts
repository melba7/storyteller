// LOFI-FORK: how Home, New, Search and the category pages look (see FORK.md and
// docs/POLISH-DESIGN.md, 7.1).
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

  it("has the same words in its empty field in every position", () => {
    // Two words: more of them are cut short where iOS puts the field into the bar.
    expect(SCREENS.get(FILES[0]!)).toMatch(/\bplaceholder="Search Podcasts"/)
  })

  it("says that nothing was found in its own half of the open phone", () => {
    // The list is as wide as the window: alone, "No Lines Found" stood on the fold, half covered.
    const page = SCREENS.get(FILES[0]!) ?? ""
    const said =
      page.match(/<(SpokenNothing|SearchNothing|SearchFailed)\b/g) ?? []
    expect(said).toHaveLength(4)
    expect(
      page.match(
        /<InTheRoom>\s*<(SpokenNothing|SearchNothing|SearchFailed)\b/g,
      ),
    ).toHaveLength(said.length)
  })

  it("says it in the room one sees, not under the bars and the keyboard", () => {
    // `flexGrow` centred it in the whole window: "No Lines Found" and its button lay under the keys.
    const books = SCREENS.get(join("apple-look", "books", "BooksSearch.tsx"))
    for (const page of [SCREENS.get(FILES[0]!), books]) {
      expect(page).toContain("const room = useFreeHeight()")
      expect(page).toContain("minHeight: room,")
      expect(page).not.toContain("flexGrow")
    }
    const state = SCREENS.get(join("podcasts", "ListState.tsx"))
    expect(state).toContain("overTheKeyboard(room, useKeyboardHeight(), bent)")
    // It stood still until the keys were gone, and jumped to the middle then.
    expect(state).toContain("paddingBottom: bent ? over : withTiming(over,")
  })

  it("begins the other part at its top, whatever asks for it", () => {
    // "Search Transcripts" under "No Episodes Found" kept the place among the shows.
    const page = SCREENS.get(FILES[0]!) ?? ""
    expect(page).toMatch(
      /function choose\(next: Part\) \{\s*list\.fromTop\(\)\s*left\.fromTop\(\)\s*setPart\(next\)\s*\}/,
    )
    expect(page.match(/\bsetPart\(/g)).toHaveLength(1)
  })

  it("begins every answer at its top, in Books and in Podcasts", () => {
    // After a search in Books the page's title and its field lay over the tiles, and the switch was
    // out of sight. After a look at the other half it showed what was found for no words at all.
    const books = SCREENS.get(join("apple-look", "books", "BooksSearch.tsx"))
    for (const [half, page = ""] of [
      ["podcasts", SCREENS.get(FILES[0]!)],
      ["books", books],
    ] as const) {
      expect(page).toContain(`useSearchWords("${half}", [list, left])`)
      // The whole page's list, and the one in the left half of the open phone.
      for (const one of ["list", "left"]) {
        expect(page).toContain(`key={${one}.round}`)
        expect(page).toContain(`{...${one}.drags}`)
      }
      expect(page).toContain("search(event.nativeEvent.text)")
      expect(page).toContain('onCancelButtonPress={() => search("")}')
    }
  })

  it("has no row with the small corners of before", () => {
    const old = filesWith(/<Pressable\b[^<]*?rounded-md/)
    expect(FILES.filter((path) => old.includes(path))).toEqual([])
    // A renamed file must not pass by not being there.
    expect(FILES.filter((path) => !SCREENS.has(path))).toEqual([])
  })
})

describe("New and Home", () => {
  it("do not begin with the same episodes, and have one name for the newest", () => {
    const home = SCREENS.get(join("podcasts", "Home.tsx")) ?? ""
    const shelves = [...home.matchAll(/<SectionHeader\s+title="([^"]+)"/g)]
    // `homeSections` has the newest episodes only while nothing is queued.
    expect(shelves.map(([, title]) => title)).toEqual([
      "On Your Phone",
      "Up Next",
      "Latest Episodes",
      "Continue Playing",
      "Your Top Shows",
      "You Might Like",
    ])
    // The heading on New, the page behind it and Library's link say the same.
    for (const file of ["LatestGrid", "Latest"]) {
      expect(SCREENS.get(join("podcasts", `${file}.tsx`))).toContain(
        'title="Latest Episodes"',
      )
    }
  })

  it("lead nowhere from a heading that has nothing under it", () => {
    // Home and the charts leave such a heading out. New's first one stays over "No Episodes Yet".
    const grid = SCREENS.get(join("podcasts", "LatestGrid.tsx")) ?? ""
    expect(grid).toMatch(
      /const nothing = rows\.length === 0 && !latest\.loading/,
    )
    expect(grid).toMatch(
      /title="Latest Episodes"\s+line=[^\n]+\s+\{\.\.\.\(nothing\s+\? \{\}\s+: \{\s*onPress:/,
    )
  })

  it("have the charts on one of them only", () => {
    expect(filesWith(/<ChartShelves\b/)).toEqual([
      join("podcasts", "DiscoverBrowse.tsx"),
    ])
    expect(filesWith(/<CategoryTiles\b/)).toEqual([
      join("podcasts", "DiscoverBrowse.tsx"),
      join("podcasts", "Search.tsx"),
    ])
  })

  it("have the date and the title under a new episode, and not the show its cover shows", () => {
    const tile = SCREENS.get(join("podcasts", "LatestTile.tsx")) ?? ""
    const words = tile.slice(tile.indexOf("<Artwork"))
    expect(words.match(/variant="\w+"/g)).toEqual([
      'variant="date"',
      'variant="coverName"',
    ])
    expect(words).toMatch(/numberOfLines=\{3\}/)
    // VoiceOver still hears whose it is, and so does who holds it (see `tilePreview`).
    expect(tile).toMatch(/tile\.title,\s*tile\.showTitle,\s*line,/)
    // While it loads: the line with the button's circle and a title of two lines.
    const loading = SCREENS.get(join("podcasts", "LatestGridSkeleton.tsx"))
    expect(loading).toMatch(/height: PLAY_LINE\.height/)
    expect(loading).toMatch(/width=\{PLAY_LINE\.height\}/)
    expect(loading).toContain("const TITLE = 17.88\n")
  })

  it("give the words of a trending episode their width", () => {
    // PressableScale puts `style` on the view inside it. Without the class its press area shrank
    // to the cover, and on the phone the rows showed no words at all.
    const row = SCREENS.get(join("podcasts", "TrendingEpisodeRow.tsx")) ?? ""
    const press = /<PressableScale\b[^]*?>\n/.exec(row)?.[0]
    expect(press).toContain('className="flex-1"')
  })

  it("open the same menu from a held cover as from an episode's row", () => {
    // The entries and their order are `menuLayout`'s, and no page has a list of its own.
    const held = filesWith(/<Link\.Menu>/, /episodeHref\(/)
    expect(held).toEqual([join("podcasts", "EpisodePeek.tsx")])
    expect(
      filesWith(
        /<Link\.Menu>\s*\{ready \? holdMenu\(menu\.layout, menu\.select\) : null\}/,
      ),
    ).toEqual(held)
  })
})
