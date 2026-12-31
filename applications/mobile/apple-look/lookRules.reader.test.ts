// LOFI-FORK: how the reader's and the Books player's sheets look (milestone N8 of
// docs/MODERN-LOOK-2-DESIGN.md; see FORK.md).
import { readFileSync, readdirSync } from "node:fs"
import { join, resolve } from "node:path"

import { describe, expect, it } from "vitest"

import { HOOKS, SCREENS } from "./lookRules"

const code = (path: string) => SCREENS.get(join(...path.split("/"))) ?? ""
const sheet = (name: string) =>
  code(`components/toolbarItems/navigation/${name}.tsx`)

describe("the reader's and the Books player's sheets", () => {
  it("draw the speeds and the sleep times 44 points high, none of them greyed out", () => {
    const chip = code("apple-look/player/SheetChip.tsx")
    expect(chip).toContain("min-h-11")
    expect(chip).toContain('chosen ? "bg-primary-fill" : "bg-sheet-group"')
    for (const panel of ["SpeedPanel", "SleepPanel"]) {
      expect(code(`apple-look/player/${panel}.tsx`)).toContain("<SheetChip")
    }
  })

  it("names every page of the contents sheet, as the router draws no other", () => {
    const folder = "app/(root)/navigation-menu"
    const pages = readdirSync(resolve(__dirname, "..", folder))
      .map((file) => file.replace(".tsx", ""))
      .filter((page) => page !== "_layout")
    expect(pages).toContain("toc")
    for (const page of pages) {
      expect(code(`${folder}/_layout.tsx`)).toContain(
        `<Tabs.Screen name="${page}" />`,
      )
    }
  })

  it("say that there are no bookmarks or highlights with an icon and words", () => {
    for (const name of ["Bookmarks", "Highlights"]) {
      expect(sheet(name), name).toContain("<EmptyState")
    }
  })

  it("highlight a chapter's row under a finger", () => {
    expect(code("apple-look/reader/SheetRow.tsx")).toContain(
      "active:bg-sheet-group",
    )
    for (const name of ["TableOfContents", "TrackList"]) {
      expect(sheet(name), name).toContain("<SheetRow")
    }
  })

  it("say how long a chapter is at its right end, as the players' lists do", () => {
    for (const name of ["TableOfContents", "TrackList"]) {
      expect(sheet(name), name).toContain("time={times.get(link)}")
    }
    const row = code("apple-look/reader/SheetRow.tsx")
    expect(row).toMatch(
      /variant="caption"\s+className="text-muted-foreground"\s+style=\{\{ fontVariant: \["tabular-nums"\] \}\}/,
    )
  })

  it("show lines that are on their way instead of a spinner", () => {
    for (const path of [
      "lofi/SearchInBook.tsx",
      "lofi/BookRecap.tsx",
      "lofi/LofiAtmosphereControls.tsx",
    ]) {
      expect(code(path), path).toContain("<SkeletonGroup")
      expect(code(path), path).not.toContain("ActivityIndicator")
      expect(code(path), path).not.toContain("Loading…")
    }
  })

  it("never have those lines under the words that take their place", () => {
    for (const name of ["lofi/SearchInBook.tsx", "lofi/BookRecap.tsx"]) {
      expect(code(name), name).toMatch(/<SkeletonGroup\b[^>]*\bunderWords\b/)
    }
  })

  it("delete a bookmark or a highlight with the red button of every swiped row", () => {
    expect(code("apple-look/settings/SwipeAway.tsx")).toMatch(
      /renderRightActions=[\s\S]*?bg-destructive[\s\S]*?<SFIcon\b[^>]*#ffffff/,
    )
    // A highlight could not be swiped at all: a finger drawn to the left was a tap on it, the sheet
    // went away and the book turned to that page.
    for (const name of ["Bookmarks", "Highlights"]) {
      expect(sheet(name), name).toMatch(
        /<SwipeAway[^<]*\bground="bg-sheet"[^<]*>\s*<SheetRow\b/,
      )
    }
  })

  it("keep the finger of a swipe also on a row that cannot be deleted", () => {
    // With its swipe switched off, the only dark theme took it for a tap and opened its editor.
    const row = code("apple-look/settings/SwipeAway.tsx")
    expect(row).not.toMatch(/<Swipeable\b[^>]*\benabled=/)
    expect(row).toMatch(/renderRightActions=\{\(\) =>\s*enabled \? \(/)
  })

  it("say once that a book has no sounds, and switch off what could not be heard in it", () => {
    expect(code("lofi/SoundsSheet.tsx")).toContain(
      "<LofiAtmosphereControls atmosphere={atmosphere} ofBook>",
    )
    const controls = code("lofi/LofiAtmosphereControls.tsx")
    expect(controls).toContain(
      "subtitle={without ? undefined : describeAtmosphere(status)}",
    )
    expect(controls).toMatch(
      /title="Volume Under the Voice"\s*className=\{still \? OFF : ""\}/,
    )
    expect(controls).toMatch(/disabled=\{still\}/)
    // A menu that is there opens, also under a row that looks switched off.
    expect(controls).toMatch(/\{still \? \(\s*howMuch\s*\) : \(\s*<Menu\b/)
  })

  it("have the page at the right end of the long bar, and under the chapter in a short one", () => {
    const bar = code("apple-look/reader/ReaderLine.tsx")
    expect(bar).toContain("paddingRight: isLong ? 20 : 14")
    expect(bar).toMatch(
      /long \? "flex-1 flex-row items-center gap-4" : "flex-1"[\s\S]*long \? "flex-1" : "leading[\s\S]*\{title\}[\s\S]*\{told\}/,
    )
  })

  it("show the reading settings on the page itself, with all of them in sight", () => {
    const sheet = code("app/(root)/reading-settings.tsx")
    // As high as its rows, like Speed. A share of the window cut its last row off when open.
    expect(sheet).toContain("<HalfSheet")
    expect(sheet).not.toContain("height=")
    // The page is the sample.
    const panel = code("apple-look/reader/ReadingPanel.tsx")
    expect(panel).not.toMatch(/<Text\b/)
    expect(code("components/Epub.tsx")).toMatch(
      /\{\(showingFootnote \|\| sheetCloses\) && \(\s*<TouchableOpacity\s+className="absolute inset-0"/,
    )
  })

  it("do not promise a book's settings for all books, as the others may have their own", () => {
    // setBookPreferencesAsDefaults writes what books without settings of their own use, nothing more.
    expect(code("apple-look/reader/ReadingPanel.tsx")).not.toContain(
      "Use for All Books",
    )
  })

  it("tell a listener how a place is kept, who has no page with a bookmark to tap", () => {
    expect(sheet("Bookmarks")).toMatch(
      /format === "audiobook"\s+\? "Choose Add Bookmark/,
    )
    expect(sheet("Highlights")).not.toContain("colour")
  })

  it("say a speed of 1.25 in the reader's menu as the speed sheet does", () => {
    // `speedWords` has room for one digit only and made 1.3 of it.
    const menu = code("apple-look/reader/ReaderMore.tsx")
    expect(menu).toContain("speed: speedWord(speeds.reading)")
    expect(menu).not.toContain("speedWords")
  })

  it("leave no side of the page dead: a tap or a swipe beside the words turns it too", () => {
    // An open phone keeps 84 free at both sides, where the thumbs are, and the page has no touch there.
    expect(code("components/Epub.tsx")).toMatch(
      /<PageSides\s+left=\{page\.left\}\s+right=\{page\.right\}/,
    )
  })

  it("count a finger's way from where it came down, as every drag of our own does", () => {
    // What iOS calls the way begins where it took the finger for a drag. On a busy phone a quick one
    // has ended by then, and the page beside which it swiped turned back (docs/LESSONS.md).
    const counted = [...SCREENS, ...HOOKS]
      .filter(([, text]) => /\bevent\.translation[XY]\b/.test(text))
      .map(([path]) => path)
    expect(counted.sort()).toEqual([
      // The mark of the place in a chapter moves with the finger from there on.
      "apple-look/reader/usePlaceDrag.ts",
      // Upstream's, only for a page without the tab bar.
      "components/MiniPlayerWidget.tsx",
    ])
  })

  it("turn a book of pictures at its sides, also with the pages set to scroll", () => {
    // Nothing of such a book scrolls, and both sides of the open phone were dead.
    const page = code("components/Epub.tsx")
    expect(page).toContain(
      "const isScrolled = scrolls && !isPictureBook(manifest)",
    )
    expect(page).toMatch(/\{isScrolled \? null : \(\s*<PageSides/)
  })

  it("let go of chosen words with their menu, at a touch beside the page", () => {
    // The menu went and the words stayed blue, with no way to have the menu back.
    expect(code("components/Epub.tsx")).toMatch(
      /setMenu\(null\)\s+void epubViewRef\.current\?\.clearSelection\(\)/,
    )
    const phone = readFileSync(
      resolve(__dirname, "../modules/readium/ios/ReadiumModule.swift"),
      "utf8",
    )
    expect(phone).toMatch(
      /AsyncFunction\("clearSelection"\)[^}]*navigator\?\.clearSelection\(\)/,
    )
  })

  it("close the menu of chosen words when another chapter comes up under it", () => {
    // It stayed over the new chapter's words after a jump from Contents.
    const page = code("components/Epub.tsx")
    expect(page).toContain("const chapter = locator.href")
    expect(page).toMatch(
      /useEffect\(\(\) => \{\s+setMenu\(null\)\s+\}, \[width, height, chapter\]\)/,
    )
  })

  it("give VoiceOver the Delete that lies behind a bookmark or a highlight", () => {
    // It could only be swiped into sight, and iOS's own rows offer theirs as an action.
    expect(code("apple-look/reader/SheetRow.tsx")).toMatch(
      /accessibilityActions=\{\s*onRemove \? \[\{ name: "remove", label: "Delete" \}\]/,
    )
    expect(sheet("Bookmarks").match(/remove\(bookmark\)/g)).toHaveLength(2)
    expect(sheet("Highlights").match(/=\{remove\}/g)).toHaveLength(2)
  })

  it("keep their rows at most 480 wide in the middle of a wide sheet", () => {
    expect(code("apple-look/player/HalfSheet.tsx")).toMatch(
      /mx-auto w-full max-w-\[480px\]/,
    )
  })

  it("give the reader's More menu the name that its hidden button cannot pass on", () => {
    // TapMenu reads `accessibilityLabel`; a BarButton's words are in `label`.
    expect(code("apple-look/reader/ReaderMore.tsx")).toMatch(
      /<TapMenu\s+label="More"/,
    )
  })

  it("open a menu in the order it is written, also upwards", () => {
    const menu = readFileSync(
      resolve(__dirname, "../modules/podcasts/ios/TapMenuView.swift"),
      "utf8",
    )
    expect(menu).toContain("button.preferredMenuElementOrder = .fixed")
  })
})
