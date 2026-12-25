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

  it("keep a spinner only where no cards arrive", () => {
    expect(filesWith(/<LoadingView spinner \/>/)).toEqual([
      // Drawn inside a sheet or the Settings page, not as a page of its own.
      join("components", "ReadingSettings.tsx"),
    ])
  })

  it("show the log entry by entry, with an icon and words when it is empty", () => {
    const log = code("apple-look", "settings", "LogPage.tsx")
    expect(log).toMatch(/<FlatList\b/)
    expect(log).toMatch(/<EmptyState\b/)
    // Not before the day's file is read, or the empty words would flash.
    expect(log).toMatch(/useState<LogEntry\[\] \| null>\(null\)/)
    // An entry is a time and a sentence. What only a developer can read is folded under it.
    expect(log).toMatch(
      /\{open \? \(\s*<Text\s+variant="date"[\s\S]*?fontFamily: CODE[\s\S]*?\{detail\}/,
    )
    expect(log).toContain("{ expanded: open }")
  })

  it("name no file and no folder of the project, and lead to where the sounds folder is linked", () => {
    const words = [...SCREENS].filter(([path]) =>
      path.startsWith(join("apple-look", "settings")),
    )
    expect(words.length).toBeGreaterThan(20)
    for (const [path, text] of words)
      expect(text.replace(/^\s*(?:\/\/|\/?\*).*$/gm, ""), path).not.toMatch(
        /LofiMusic|CREDITS\.md|Atmosphere folder|scores into|sounds and scores|This build/,
      )
    for (const page of ["SharePage", "AdsPage"])
      expect(code("apple-look", "settings", `${page}.tsx`), page).toMatch(
        /<LinkRow\b[^>]*>?[\s\S]*?pushOnce\(router, ACCOUNT_SOUNDS_HREF\)/,
      )
  })

  it("leave a switch that is on in iOS's own green, everywhere", () => {
    // Purple is for a check and for what can be tapped. iOS has a green for light and for dark.
    expect(code("components", "ui", "switch.tsx")).not.toMatch(
      /tintColorClassName=/,
    )
    for (const file of filesWith(/<Switch\b/)) {
      const drawn = SCREENS.get(file)!.match(/<Switch\b[\s\S]*?\/>/g) ?? []
      for (const one of drawn) expect(one, file).not.toMatch(/\btrue:|[tT]int/)
    }
  })

  it("draw the theme that is edited on a page of its own, and the rest in the app's colours", () => {
    const editor = code("components", "CustomThemeEditor.tsx")
    // Save is the bar's own button, which iOS dims.
    expect(editor).toMatch(/disabled=\{cannotSave\}/)
    // A field in the app's dark grey had the theme's dark words on it: only the page has them now.
    expect(editor).toMatch(
      /<PagePreview\b[^>]*colors=\{\{ foreground, background \}\}/,
    )
    expect(editor).not.toMatch(/color: foreground/)
    expect(editor).toMatch(/<FieldRow\b/)
  })
})
