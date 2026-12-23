// LOFI-FORK: the second look round on the podcast player's sheets (see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS } from "./lookRules"

function code(name: string) {
  return SCREENS.get(join("podcasts", `${name}.tsx`)) ?? ""
}

describe("the podcast player's sheets", () => {
  it.each([
    "SpeedPanel",
    "SleepTimerSheet",
    "ChapterList",
    "ChapterBar",
    "PlayerQueue",
    "PlayerPages",
    "TranscriptView",
    "TranscriptRow",
    "TranscriptSearchRow",
    "PlayerClose",
  ])("%s springs what is pressed instead of dimming it", (name) => {
    expect(code(name)).not.toMatch(/active:opacity/)
  })

  it.each(["SpeedPanel", "SleepTimerSheet"])(
    "%s offers its choices as chips",
    (name) => {
      expect(code(name)).toMatch(/<ChoiceChip\b[\s\S]*?chosen=/)
    },
  )

  it("lifts a sheet with a text field above the keyboard", () => {
    // A short sheet lies wholly behind the number pad: scrolling inside it never shows the field.
    const sheets = [...SCREENS].filter(
      ([path, text]) =>
        path.startsWith("podcasts") &&
        /<Modal\b/.test(text) &&
        /<TextInput\b/.test(text),
    )
    expect(sheets.length).toBeGreaterThan(0)
    for (const [path, text] of sheets) {
      expect(text, path).toMatch(/useKeyboardState\(/)
      expect(text, path).not.toMatch(/automaticallyAdjustKeyboardInsets/)
    }
  })

  it("fills the chosen chip, keeps the others in full ink, and ticks", () => {
    const chip = code("ChoiceChip")
    expect(chip).toMatch(/haptic="pick"/)
    expect(chip).toMatch(/bg-primary/)
    expect(chip).toMatch(/bg-secondary/)
    expect(chip).not.toMatch(/muted/)
    expect(chip).toMatch(/selected: chosen/)
  })

  it("ends the sleep choices with turning the timer off", () => {
    expect(code("SleepTimerSheet")).toMatch(
      /SLEEP_PRESET_MINUTES\.map[\s\S]*"End of chapter"[\s\S]*"End of episode"[\s\S]*"Turn off the timer"[\s\S]*?<\/ScrollView>/,
    )
  })

  it.each(["ChapterList", "PlayerQueue", "TranscriptRow", "PlayerPages"])(
    "%s springs its rows and lights them while pressed",
    (name) => {
      expect(code(name)).toMatch(/<PressableScale[^>]*?size="row"/)
      expect(code(name)).toMatch(/rowPress\(sheet\.ink\)/)
    },
  )

  it("shows six lines while the transcript loads", () => {
    const view = code("TranscriptView")
    expect(view).not.toMatch(/ActivityIndicator/)
    expect(view).toMatch(/<SkeletonGroup\b[\s\S]*<Skeleton\b/)
    expect(
      view.match(/LINE_WIDTHS = \[([^\]]*)\]/)?.[1]?.split(","),
    ).toHaveLength(6)
  })

  it.each(["TranscriptView", "PlayerQueue", "PlayerPages"])(
    "%s says what is missing with an empty state in the sheet's colours",
    (name) => {
      expect(code(name)).toMatch(/<EmptyState\b[\s\S]*?colors=\{sheet\}/)
    },
  )

  it("keeps the Skip heading over the chapters while they scroll", () => {
    expect(code("ChapterList")).toMatch(
      />\s*Skip\s*<\/Text>[\s\S]*<ScrollView\b/,
    )
    expect(code("ChapterList")).toMatch(/trackColor=\{\{ false:/)
  })
})
