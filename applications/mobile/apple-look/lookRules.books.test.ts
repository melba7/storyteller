// LOFI-FORK: how the Books grids and Search look when there is nothing to show (see FORK.md
// and docs/MODERN-LOOK-2-DESIGN.md, N7).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS, filesWith, imported } from "./lookRules"

const GRID = SCREENS.get(join("apple-look", "books", "BooksGrid.tsx")) ?? ""
/** The page around it, which says what stands there without books. */
const PAGE = SCREENS.get(join("components", "BookGrid.tsx")) ?? ""
const SEARCH = SCREENS.get(join("apple-look", "books", "BooksSearch.tsx")) ?? ""

describe("Books lists", () => {
  it("shows an empty grid as an icon, a title and a line under it", () => {
    expect(imported(GRID, "@/podcasts/EmptyState")).toEqual(["EmptyState"])
    expect(GRID).toContain("<EmptyState {...empty} />")
    expect(GRID).toMatch(/books\.length === 0 \? \(\s*nothing/)
    for (const part of [/\bicon:/, /\btitle:/, /\bbody:/]) {
      expect(PAGE).toMatch(part)
    }
  })

  it("asks for the books again only when it is told to", () => {
    // A query's hook that appears after a failure asks at once: the page would go round and round.
    const unread = GRID.slice(
      GRID.indexOf("export function BooksUnread"),
      GRID.indexOf("export function PullProblem"),
    )
    expect(unread).toContain("Your Books Couldn’t Be Read")
    expect(unread).not.toMatch(/\buse\w+Query\(/)
  })

  it("keeps the count line for real counts", () => {
    expect(GRID).not.toContain("emptyText")
    expect(GRID).toMatch(/reading \? "\\u00a0" : countLine\(books, about\)/)
  })

  it("says what to do in Search before anything is typed", () => {
    expect(SEARCH).toContain('title="Search Your Books"')
    expect(SEARCH).toContain('title="No Books Found"')
    expect(SEARCH).toMatch(/term\.trim\(\)/)
  })

  it("has the same words in Search's field in every window", () => {
    // On the open phone the field has 187 for them, so only a short line fits everywhere.
    expect(SEARCH).toContain('placeholder="Search Books"')
  })
})

describe("The names of Books' shelves", () => {
  const PAGE_OF_ONE = join("app", "(root)", "shelf", "[type].tsx")
  /** The original app's own Home, which iOS doesn't show. */
  const OLD_HOME = join("app", "(root)", "index.tsx")

  it("are the words that the menus, the book's page and Podcasts have for the same state", () => {
    const names = SCREENS.get(PAGE_OF_ONE) ?? ""
    expect(names).toMatch(/"on-device": "Downloaded"/)
    expect(names).toMatch(/"start-reading": "To Read"/)
  })

  it("leave no second word for either of them on any page", () => {
    const others =
      /["'>]\s*(On (This|this) Device|On this device|On Phone|Start Reading)\s*["'<]/
    expect(
      [...SCREENS]
        .filter(([file, code]) => file !== OLD_HOME && others.test(code))
        .map(([file]) => file),
    ).toEqual([])
  })
})

describe("The people on a book's page", () => {
  const words =
    SCREENS.get(join("apple-look", "books", "BookWordsTop.tsx")) ?? ""

  it("stand on one line without wrapping, which put names with a wider touch 11 too low", () => {
    expect(words).toMatch(/oneLine \? "flex-row pt-0\.5" : "pt-0\.5"/)
    expect(words).not.toMatch(/flex-wrap/)
  })

  it("read as one run of text: the dot and the spaces around it are letters of the second name's line", () => {
    // A gap between the two was wider than a space, so the dot stood nearer to "Read by".
    expect(words).toContain('by={oneLine ? " · Read by " : "Read by "}')
    expect(words).not.toMatch(/oneLine \? "[^"]*\bgap-/)
  })

  it("keep their touch to themselves where each has a line of its own", () => {
    // The lower half of the author's name opened the page of who read it.
    expect(words).toContain("under={stacked ? 0 : REACH}")
    expect(words).toContain("over={stacked ? 0 : REACH}")
  })
})

describe("The words beside the cover of a book's page", () => {
  const top = SCREENS.get(join("apple-look", "books", "BookTop.tsx")) ?? ""

  it("have a width of their own, so that a text breaks its lines there after a turn too", () => {
    // With only `flex` the text ran out of the glass, one line for each paragraph, when the open phone
    // was turned upright: until then the words had stood in the right half.
    expect(top).toMatch(/width: wide\.words,\s*marginLeft: COLUMN\.gap/)
    expect(top).not.toMatch(/\bflex: 1\b/)
  })
})

describe("A book's tile", () => {
  const code = (...path: string[]) => SCREENS.get(join(...path)) ?? ""
  const TILE = code("apple-look", "books", "BookTile.tsx")
  const WORDS = code("apple-look", "books", "BookWords.tsx")

  it("keeps the room of a title of two lines and the quiet one, so that all rows are level", () => {
    // Cut after one line nearly every title ended in "…", also the short ones.
    expect(WORDS).toMatch(/variant=\{TITLES\[place\]\}[^]*?numberOfLines=\{2\}/)
    expect(TILE).toMatch(/minHeight: underCover\(/)
    expect(code("apple-look", "GridSkeleton.tsx")).toMatch(
      /height: underCover\(fontScale, button\)/,
    )
  })

  it("has nothing on its cover, as New's episodes: the button ends the line under it", () => {
    for (const tile of [TILE, code("podcasts", "LatestTile.tsx")]) {
      // Under the cover, counted from its lower edge.
      expect(tile).toMatch(/\bunder=\{(size|over \+ height)\}/)
      expect(tile).not.toMatch(/\babsolute\b/)
    }
    const button = code("apple-look", "PlayCircle.tsx")
    expect(button).toMatch(/top: under, paddingTop: SPACE\.underCover/)
    // One look in both halves: a small pill's ground, and the purple of what can be tapped.
    expect(button).toMatch(/"--color-accent",\s*"--color-primary"/)
    expect(filesWith(/<PlayCircle\b/)).toEqual([
      join("apple-look", "books", "CarryOnButton.tsx"),
      join("podcasts", "LatestTile.tsx"),
    ])
  })

  it("has a button on one shelf only, Home's Currently Reading", () => {
    expect(TILE).toMatch(/button = false/)
    expect(filesWith(/<CarryOnButton\b/)).toEqual([
      join("apple-look", "books", "BookRow.tsx"),
      join("apple-look", "books", "BookTile.tsx"),
    ])
    expect(filesWith(/<Shelf\s[^>]*?\bbutton=/)).toEqual([
      join("apple-look", "books", "BooksHome.tsx"),
    ])
    expect(code("apple-look", "books", "BooksGrid.tsx")).not.toMatch(
      /<BookTile\s[^>]*?\bbutton\b/,
    )
    expect(code("apple-look", "books", "BooksHome.tsx")).toContain(
      "button={shelf.id === reading.id}",
    )
  })

  it("marks a book that is only a text, and only where most books can be heard", () => {
    expect(TILE).toContain('marked={marks && !button && kind === "Ebook"}')
    for (const list of [
      code("apple-look", "books", "BooksGrid.tsx"),
      code("components", "Shelf.tsx"),
    ])
      expect(list).toMatch(/const marks = useMarksTexts\(\)[^]*marks=\{marks\}/)
  })
})

describe("A book, a show or an episode that is gone", () => {
  it("says so on its page, with Back in the bar and the way to the library", () => {
    const page = SCREENS.get(join("apple-look", "books", "BookPage.tsx")) ?? ""
    const empty = /<EmptyState\b[^]*?\n\s*\/>/.exec(page)?.[0]
    expect(empty).toMatch(/Book Not Found"/)
    expect(empty).toMatch(/action=\{toLibrary\}/)
    expect(page).toMatch(/useLibraryAction\("books"\)/)
    expect(page).toMatch(/<ScreenBar title="Book" titleHidden \/>/)
    for (const name of ["PodcastShow", "PodcastEpisode", "ShowSettingsScreen"])
      // What could not be read is tried again; what is not there has no second try.
      expect(SCREENS.get(join("podcasts", `${name}.tsx`)), name).toMatch(
        /action: TRY_AGAIN \}\s*: \{ action: toLibrary \}/,
      )
  })
})

describe("Home on the open phone", () => {
  const TOP = SCREENS.get(join("apple-look", "books", "HomeTop.tsx")) ?? ""

  it("has its heading level with the switch and its rows level with the card", () => {
    // Each of the two rows is as high as what stands in its left half, so the switch and the notes
    // over the card may have any height, and no number here has to follow them.
    expect(TOP).toMatch(
      /<SectionSwitch current="books" \/>[\s\S]*<Heading\b[\s\S]*\{children\}[\s\S]*<Rows\b/,
    )
    expect(TOP).not.toMatch(/BUTTON|SWITCH/)
  })

  it("has the grey shape of the card where the card will be", () => {
    // Both stand in the same place under the switch, so nothing moves when the books are read.
    expect(SCREENS.get(join("apple-look", "books", "BooksHome.tsx"))).toMatch(
      /<HomeTop\b[^]*?\{waits \? \(\s*<BooksHomeSkeleton \/>\s*\) : top\.card \? \(\s*<ContinueCard\b[^]*?<\/HomeTop>/,
    )
  })
})

describe("New", () => {
  const books = SCREENS.get(join("apple-look", "books", "BooksNew.tsx")) ?? ""
  const podcasts = SCREENS.get(join("podcasts", "LatestGrid.tsx")) ?? ""

  it("begins with what is new and not with the card that Home has", () => {
    expect(books).not.toMatch(/ContinueCard|CardSkeleton|BookRow/)
  })

  it("has its heading at the same place in both halves of the app", () => {
    for (const [page, title] of [
      [books, "Recently Added"],
      [podcasts, "Latest Episodes"],
    ] as const) {
      // Right under the switch, with the same part that keeps the same air over it.
      expect(page).toMatch(
        new RegExp(
          `<SectionSwitch current="\\w+" />\\s*(\\{[^<]*)?<SectionHeader\\s+first\\s+title="${title}"`,
        ),
      )
      expect(page).toMatch(
        /import \{ SectionHeader \} from "(@\/podcasts|\.)\/SectionHeader"/,
      )
    }
  })
})

describe("Pages with two halves", () => {
  it("leaves the rooms of the halves to Halves", () => {
    // On the open phone the page around the halves knows the whole window. Handed to what stands in
    // the right half, that room put the words of a book's page under its cover.
    expect(filesWith(/<Halves\b/, /<PaneFrame\b/)).toEqual([])
  })
})
