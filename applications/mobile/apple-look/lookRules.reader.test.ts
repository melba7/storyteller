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

  it("open a menu in the order it is written, also upwards", () => {
    const menu = readFileSync(
      resolve(__dirname, "../modules/podcasts/ios/TapMenuView.swift"),
      "utf8",
    )
    expect(menu).toContain("button.preferredMenuElementOrder = .fixed")
  })
})
