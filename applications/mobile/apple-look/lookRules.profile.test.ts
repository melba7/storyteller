// LOFI-FORK: rules for how Profile, Stats, Ad results and Show settings look (see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS, imported } from "./lookRules"

const code = (name: string) => SCREENS.get(join("podcasts", `${name}.tsx`))!

describe("Profile's pages", () => {
  it("show card shapes while loading, never a lone spinner", () => {
    for (const name of ["Stats", "AdResults", "ShowSettingsScreen"]) {
      expect(code(name), name).toMatch(/<RowsSkeleton place="card" \/>/)
      expect(code(name), name).not.toMatch(/ActivityIndicator/)
    }
  })

  it("say what is missing or failed with an icon, not a lone grey line", () => {
    for (const name of [
      "Profile",
      "Stats",
      "AdResults",
      "ShowSettingsScreen",
    ]) {
      expect(code(name), name).toMatch(/<EmptyState\b/)
      expect(code(name), name).not.toMatch(/px-8 py-12 text-center/)
    }
    for (const name of ["Stats", "AdResults", "ShowSettingsScreen"])
      expect(code(name), name).toMatch(/tone(?:=|: )"error"/)
  })

  it("put their sections under the same group titles", () => {
    for (const name of ["Stats", "AdResults", "ShowSettingsScreen"])
      expect(code(name), name).toMatch(/<SettingsGroup title=/)
    expect(code("Stats")).toMatch(/<SettingsGroup title="Last 30 days">/)
  })

  it("spring under the finger", () => {
    for (const name of ["StatsCard", "AppearanceSection", "PlaybackSection"]) {
      expect(imported(code(name), "react-native"), name).not.toContain(
        "Pressable",
      )
      expect(code(name), name).toMatch(/<PressableScale\b/)
    }
    expect(code("AppearanceSection")).toMatch(/haptic="pick"/)
  })

  it("light up a row of a group from side to side, as iOS's settings do", () => {
    expect(code("SettingsGroup")).not.toMatch(/PressableScale/)
    expect(code("SettingsGroup")).toMatch(/active:bg-foreground\/10 -mx-5/)
  })

  it("let a total's value go under its label when the words are large", () => {
    for (const name of ["Stats", "AdResults"])
      expect(code(name), name).toMatch(/flex-row flex-wrap/)
  })
})
