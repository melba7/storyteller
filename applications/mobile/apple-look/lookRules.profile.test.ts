// LOFI-FORK: rules for how the Settings sheet, its pages, Ad Skipping Results and Show Settings look
// (see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { HOOKS, SCREENS, filesWith } from "./lookRules"

const code = (name: string) => SCREENS.get(join("podcasts", `${name}.tsx`))!
const SETTINGS = join("apple-look", "settings")
const setting = (name: string) => SCREENS.get(join(SETTINGS, `${name}.tsx`))!
/** The pages in the account sheet, by the name of their file. */
const PAGES = [...SCREENS.keys()]
  .filter((path) => path.startsWith(SETTINGS) && path.endsWith("Page.tsx"))
  .map((path) => path.slice(SETTINGS.length + 1, -".tsx".length))
  .filter((name) => name !== "SettingsPage")

describe("the pages of the Settings sheet", () => {
  it("are called Settings by the sheet, by its button and by the words that lead there", () => {
    expect(code("Profile")).toContain('<SettingsPage title="Settings">')
    expect(code("ScreenBar")).toContain('accessibilityLabel="Settings"')
    // It was called Profile. In quotes and without a slash it is a word that one reads.
    const named = [...SCREENS, ...HOOKS]
      .filter(([, text]) => /"[^"/\n]*\bProfile\b[^"/\n]*"/.test(text))
      .map(([path]) => path)
    expect(named).toEqual([])
  })

  it("show card shapes while loading, never a lone spinner", () => {
    for (const name of ["AdResults", "ShowSettingsScreen"]) {
      expect(code(name), name).toMatch(/<RowsSkeleton place="group" \/>/)
      expect(code(name), name).not.toMatch(/ActivityIndicator/)
    }
    for (const name of PAGES)
      expect(setting(name), name).not.toMatch(/ActivityIndicator/)
  })

  it("have a switch that is as wide as the groups under it", () => {
    const speed = SCREENS.get(join("apple-look", "player", "SpeedPanel.tsx"))!
    for (const page of [setting("StatsPage"), setting("AppearancePage"), speed])
      expect(page).toMatch(/<Segments\b[^>]*\bfill\b/)
  })

  it("have shapes that the colour of their own group does not hide", () => {
    expect(code("RowsSkeleton").match(/onCard=\{card\}/g)).toHaveLength(3)
    expect(SCREENS.get(join("apple-look", "Skeleton.tsx"))).toMatch(
      /card === null \|\| onCard \? \{\} : \{ backgroundColor: card \}/,
    )
  })

  it("say what is missing or failed with an icon, not a lone grey line", () => {
    for (const page of [
      code("AdResults"),
      code("ShowSettingsScreen"),
      ...["StatsPage", "FontsPage", "LogPage", "ServerPage"].map(setting),
    ])
      expect(page).toMatch(/<EmptyState\b/)
    for (const page of [
      code("AdResults"),
      code("ShowSettingsScreen"),
      setting("StatsPage"),
    ])
      expect(page).toMatch(/tone(?:=|: )"error"/)
  })

  it("are all one column of the same groups under the same bar", () => {
    expect(PAGES.length).toBeGreaterThan(12)
    for (const name of PAGES)
      expect(setting(name), name).toMatch(/<Settings(?:Page|Bar)\b/)
    for (const name of ["Profile", "AdResults", "ShowSettingsScreen"]) {
      expect(code(name), name).toMatch(/<SettingsPage\b/)
      expect(code(name), name).toMatch(/<GroupedSection\b/)
    }
  })

  it("close with the round X at the leading top, never with a word or a check", () => {
    const bar = setting("SettingsBar")
    expect(bar).toMatch(/icon="xmark"\s*accessibilityLabel="Close"/)
    expect(bar).not.toMatch(/checkmark|\bword\(/)
    // A way back or a page's own Cancel stands there instead, so there are never two.
    expect(bar).toMatch(/left \?\? \(first \? close : undefined\)/)
    expect(
      [...SCREENS]
        .filter(([path]) => path.startsWith(SETTINGS))
        .filter(([, text]) => /"Done"/.test(text))
        .map(([path]) => path),
    ).toEqual([])
  })

  it("have a filled check only where something is saved, and X as its Cancel", () => {
    const saved = filesWith(/\bbarWord\("\w+", "checkmark"\)/)
    expect(saved).toEqual([
      join("components", "CustomThemeEditor.tsx"),
      join("podcasts", "ArrangeShows.tsx"),
      join("podcasts", "PlaylistEditor.tsx"),
    ])
    expect(SCREENS.get(saved[0]!)).toMatch(/barWord\("Cancel", "xmark"\)/)
  })

  it("have one kind of title, in the bar's row", () => {
    expect(setting("SettingsBar")).toMatch(
      /fontSize: sheetTitleSize\(fontScale\),\s*fontWeight: "600"/,
    )
    expect(code("Profile")).not.toMatch(/<SettingsPage\b[^>]*\blarge\b/)
  })

  it("have rows with a menu or a switch for a choice, no row of chips", () => {
    // Each kind of row is drawn in one place (rows.tsx), so a page has no box of its own.
    const boxes = PAGES.filter((name) =>
      /\brounded-(?:2xl|3xl|full)\b/.test(setting(name)),
    )
    expect(boxes).toEqual([])
    expect(filesWith(/<Choices\b/)).toEqual([])
  })

  it("set the text of the books with the reader's own steppers, not with sliders", () => {
    const reader = SCREENS.get(
      join("apple-look", "reader", "ReadingPanel.tsx"),
    )!
    const page = setting("ReadingPage")
    expect(page).toMatch(/<SizeRow\b/)
    expect(reader).toMatch(/<SizeButtons\b/)
    expect(page).not.toMatch(/Slider/)
    for (const title of ["Line Spacing", "Left Margin", "Right Margin"])
      for (const place of [page, reader])
        expect(place, title).toMatch(
          new RegExp(`<StepperRow\\s+title="${title}"`),
        )
  })

  it("light up a row of a group from side to side, as iOS's settings do", () => {
    expect(code("SettingsGroup")).not.toMatch(/PressableScale/)
    expect(code("SettingsGroup")).toMatch(/active:bg-foreground\/10 -mx-5/)
    for (const row of [
      SCREENS.get(join("apple-look", "GroupedList.tsx"))!,
      setting("PictureRow"),
    ]) {
      expect(row).toMatch(/active:bg-foreground\/10/)
      expect(row).not.toMatch(/PressableScale/)
    }
  })

  it("give the quiet line of a picture's row all the room under the name and its number", () => {
    // Beside a number the closed phone has 135 points for "148 skipped · 5 taken back, 4 missed".
    expect(setting("PictureRow")).toMatch(
      /<View className="flex-row items-baseline gap-3">[\s\S]*?\{title\}[\s\S]*?\{value\}\s*<\/Text>\s*\)\}\s*<\/View>\s*\{line === ""/,
    )
  })

  it("let a value go under its words when the words are large", () => {
    const list = SCREENS.get(join("apple-look", "GroupedList.tsx"))
    expect(list).toMatch(/return useWindowDimensions\(\)\.fontScale > 1\.5/)
    expect(list).toMatch(/valueBelow = useBigRows\(\)/)
  })
})
