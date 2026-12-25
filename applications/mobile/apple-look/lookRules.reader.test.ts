// LOFI-FORK: how the reader's and the Books player's sheets look (milestone N8 of
// docs/MODERN-LOOK-2-DESIGN.md; see FORK.md).
import { readFileSync, readdirSync } from "node:fs"
import { join, resolve } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS } from "./lookRules"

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

  it("say a speed of 1.25 in the reader's menu as the speed sheet does", () => {
    // `speedWords` has room for one digit only and made 1.3 of it.
    const menu = code("apple-look/reader/ReaderMore.tsx")
    expect(menu).toContain("speed: speedWord(speeds.reading)")
    expect(menu).not.toContain("speedWords")
  })

  it("keep their rows at most 480 wide in the middle of a wide sheet", () => {
    expect(code("apple-look/player/HalfSheet.tsx")).toMatch(
      /mx-auto w-full max-w-\[480px\]/,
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
