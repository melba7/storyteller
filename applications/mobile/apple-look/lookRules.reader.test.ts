// LOFI-FORK: how the reader's and the Books player's sheets look (milestone N8 of
// docs/MODERN-LOOK-2-DESIGN.md; see FORK.md).
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS } from "./lookRules"

const code = (path: string) => SCREENS.get(join(...path.split("/"))) ?? ""
const sheet = (name: string) =>
  code(`components/toolbarItems/navigation/${name}.tsx`)

describe("the reader's and the Books player's sheets", () => {
  it("draw speed presets 44 points high, the unchosen ones not greyed out", () => {
    const speed = code("components/toolbarItems/SpeedItem.tsx")
    expect(speed).toContain("h-11 min-h-11 min-w-11 rounded-full")
    expect(speed).toContain("bg-background dark:bg-secondary")
    expect(speed).toContain('speed !== value && "text-foreground"')
  })

  it("say that there are no bookmarks or highlights with an icon and words", () => {
    for (const name of ["Bookmarks", "Highlights"]) {
      expect(sheet(name), name).toContain("<EmptyState")
    }
  })

  it("highlight a chapter's row under a finger", () => {
    for (const name of ["TableOfContents", "TrackList"]) {
      expect(sheet(name), name).toContain("active:bg-secondary")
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
