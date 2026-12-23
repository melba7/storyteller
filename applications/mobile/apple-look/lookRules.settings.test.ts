// LOFI-FORK: rules for how the pages behind Settings look (see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS, filesWith, imported } from "./lookRules"

const code = (...path: string[]) => SCREENS.get(join(...path))!

describe("the pages behind Settings", () => {
  it("load as three card shapes, not a lone spinner", () => {
    const loading = code("components", "LoadingView.tsx")
    expect(imported(loading, "@/apple-look/Skeleton")).toContain(
      "SkeletonGroup",
    )
    expect(loading).toMatch(/CARD_ROWS = \[\d+, \d+, \d+\]/)
    expect(loading).toMatch(/if \(!spinner\)/)
  })

  it("keep the reader's spinner, where no cards arrive", () => {
    const reader = [
      join("app", "(root)", "read", "[uuid].tsx"),
      join("components", "Epub.tsx"),
      // Drawn inside a sheet or the Settings page, not as a page of its own.
      join("components", "ReadingSettings.tsx"),
    ]
    expect(filesWith(/<LoadingView spinner \/>/).sort()).toEqual(reader.sort())
  })

  it("show the log in a card, with an icon and words when it is empty", () => {
    const log = code("app", "(root)", "log.tsx")
    expect(log).toMatch(/bg-secondary [^"]*rounded-3xl/)
    expect(log).toMatch(/<EmptyState\b/)
    // Not before the day's file is read, or the empty words would flash.
    expect(log).toMatch(/useState<string\[\] \| null>\(null\)/)
  })

  it("draw the theme editor's Save and fields in the theme's own colours", () => {
    const editor = code("components", "CustomThemeEditor.tsx")
    // Off, it is a pale fill of the text's colour: on, the app's full tint.
    expect(editor).toMatch(/style=\{cannotSave \? faint : undefined\}/)
    // A field in the app's dark grey had the theme's dark words on it.
    expect(editor).toMatch(/style=\{\[\{ color: foreground \}, faint\]\}/)
  })
})
