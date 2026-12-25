// LOFI-FORK: the second look round on the podcast player's sheets (see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { HOOKS, SCREENS } from "./lookRules"

function code(name: string) {
  return SCREENS.get(join("podcasts", `${name}.tsx`)) ?? ""
}

/** What both players share. */
function shared(name: string) {
  return SCREENS.get(join("apple-look", "player", `${name}.tsx`)) ?? ""
}

describe("the podcast player's sheets", () => {
  it.each([
    "SpeedSheet",
    "SleepTimerSheet",
    "ChapterList",
    "PlayerQueue",
    "PlayerPages",
    "TranscriptView",
    "TranscriptRow",
    "TranscriptSearchRow",
    "PlayerClose",
  ])("%s springs what is pressed instead of dimming it", (name) => {
    expect(code(name)).not.toMatch(/active:opacity/)
  })

  it.each(["SpeedPanel", "SleepPanel"])(
    "%s offers its choices as chips",
    (name) => {
      expect(shared(name)).toMatch(/<SheetChip\b[\s\S]*?chosen=/)
    },
  )

  it("has the notes of the episode's page, whose times play from there", () => {
    for (const name of ["EpisodeNotes", "PlayerPages"]) {
      expect(code(name), name).toContain("<NotesText")
    }
    expect(code("NotesText")).toContain("playFrom(piece.seconds)")
    expect(code("NotesText")).toContain('fontVariant: ["tabular-nums"]')
  })

  it("leaves a sheet with a text field to iOS, which lifts it above the keyboard", () => {
    // A sheet of our own lay wholly behind the number pad.
    const sheets = [...SCREENS].filter(
      ([path, text]) =>
        path.startsWith("podcasts") &&
        /<Modal\b/.test(text) &&
        /<TextInput\b/.test(text),
    )
    expect(sheets.map(([path]) => path)).toEqual([])
    expect(code("SleepTimerSheet")).toMatch(/<SleepPanel\b[\s\S]*onOwn=/)
    // The field stands alone in the sheet: with all choices over the keyboard the sheet reached up
    // to the clock of a closed iPhone Duo.
    expect(shared("SleepPanel")).toMatch(
      /if \(own\)\s+return \(\s+<HalfSheet\b[^>]*onBack=[\s\S]*?<OwnTime\b[\s\S]*?<\/HalfSheet>/,
    )
    expect(shared("SleepPanel")).toMatch(/<TextInput\b/)
    const layout =
      SCREENS.get(join("app", "(root)", "podcasts", "_layout.tsx")) ?? ""
    expect(layout).toMatch(/name="sleep" options=\{PLAYER_SHEET\}/)
    expect(layout).toMatch(/PLAYER_SHEET = \{\s*presentation: "formSheet"/)
  })

  it("fills the chosen chip, keeps the others in full ink, and ticks", () => {
    const chip = shared("SheetChip")
    expect(chip).toMatch(/\bpick\(\)/)
    expect(chip).toMatch(/bg-primary-fill/)
    expect(chip).toMatch(/bg-sheet-group/)
    expect(chip).not.toMatch(/muted/)
    expect(chip).toMatch(/selected: chosen/)
  })

  it("has the sleep choices in the order they are used, after a timer that runs", () => {
    const panel = shared("SleepPanel")
    expect(panel).toMatch(
      /title="Turn Off"[\s\S]*ends\.map\(chip\)[\s\S]*pairsOf\(minutes\)[\s\S]*label="Other Time…"[\s\S]*\{hint\}/,
    )
    // "Start" comes with a number, and the return of a keyboard that has one does the same.
    expect(panel).toMatch(
      /minutes === null \? null : \(\s*<View[\s\S]*title="Start"/,
    )
    expect(panel).toMatch(/onSubmitEditing=\{start\}/)
    // Both halves offer the same minutes.
    for (const [path, minutes] of [
      [join("podcasts", "SleepTimerSheet.tsx"), "SLEEP_SHEET_MINUTES.map"],
      [join("lofi", "SleepSheet.tsx"), "minutes={minutes}"],
    ] as const)
      expect(SCREENS.get(path)).toContain(minutes)
  })

  it("comes from the menu's last entry with the field for another time open", () => {
    for (const [route, sheet] of [
      [join("app", "(root)", "podcasts", "sleep.tsx"), "SleepTimerSheet"],
      [join("app", "(root)", "sleep.tsx"), "SleepSheet"],
    ] as const)
      expect(SCREENS.get(route)).toContain(
        `<${sheet} other={other !== undefined} />`,
      )
    // A first tap must reach "Start" and not only put the keyboard away. On a phone on its side
    // the keyboard would lie over the field.
    const sheet = shared("HalfSheet")
    expect(sheet).toContain('keyboardShouldPersistTaps="handled"')
    expect(sheet).toContain("automaticallyAdjustKeyboardInsets={full}")
  })

  it("moves the speed by one step with VoiceOver, on one slider without buttons beside it", () => {
    const panel = shared("SpeedPanel")
    expect(panel).toMatch(
      /accessibilityRole="adjustable"[\s\S]*\bspeedAfter\(value, actionName[\s\S]*<Slider\b[\s\S]*presets\.map/,
    )
    expect(panel).not.toMatch(/"(?:minus|plus|Slower|Faster)"/)
  })

  it("opens the speed and the sleep timer as menus out of their buttons, in both players", () => {
    expect(shared("PlayerTransport")).toMatch(
      /<TapMenu\b[\s\S]*entries=\{entries\}/,
    )
    expect(
      SCREENS.get(join("apple-look", "mini", "MiniButton.tsx")) ?? "",
    ).toMatch(/<TapMenu\b[\s\S]*entries=\{entries\}/)
    // Its place in the row has no width: without one of its own it is drawn, but not touched.
    expect(shared("PlayerTransport")).toMatch(
      /<TapMenu\b[^>]*style=\{\{ width: SIDE_BOX \}\}/,
    )
    const books = join("apple-look", "bookPlayer", "useBookMenus.ts")
    // Their last entry opens the sheet, which has all speeds and any number of minutes.
    for (const [menus, sheet] of [
      [join("podcasts", "usePlayerSpeed.ts"), /other: .*"\/podcasts\/speed"/],
      [
        join("podcasts", "usePlayerSleep.ts"),
        /other: .*"\/podcasts\/sleep\?other=yes"/,
      ],
      [books, /other: .*openBookSpeed\(/],
      [books, /other: openOtherSleep/],
    ] as const) {
      expect(HOOKS.get(menus)).toMatch(sheet)
    }
  })

  // The queue's rows are the ones of the Up Next page (podcasts/QueueRowSwipe.tsx).
  it.each(["ChapterList", "TranscriptRow"])(
    "%s springs its rows and lights them while pressed",
    (name) => {
      expect(code(name)).toMatch(/<PressableScale[^>]*?size="row"/)
      expect(code(name)).toMatch(/rowPress\(sheet\.ink\)/)
    },
  )

  it("lights the transcript's magnifier while one searches, and a tap ends the search", () => {
    for (const name of ["TranscriptPage", "TranscriptPanel"]) {
      expect(code(name), name).toContain("selected={searching}")
      expect(code(name), name).toContain("onPress={() => search(!searching)}")
    }
    // On its own page it is a round button, beside the player it stands in the panel's head.
    expect(shared("PlayerBars")).toContain("lit={!!selected}")
    expect(code("TranscriptPanel")).toMatch(/searching \? colors\.ink/)
  })

  it("writes the transcript in the face of a book, there and on the episode's page", () => {
    expect(code("TranscriptRow")).toContain('"ui-serif"')
    expect(code("TranscriptRow")).toContain("leading-[26.83px] font-normal")
    // The words that were found are in the same letters, so a line keeps its height.
    expect(code("TranscriptRow").match(/fontFamily: SERIF/g)).toHaveLength(2)
    expect(code("EpisodeTranscript")).toContain('fontFamily: "ui-serif"')
  })

  it("draws the bookmarks with the rows of the Bookmarks page", () => {
    for (const name of ["PlayerPages", "EpisodeBookmarks", "Bookmarks"]) {
      expect(code(name)).toMatch(/<BookmarkRow\b/)
    }
  })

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

  it("closes a book's chapters with the lit button, and has their length with the heading", () => {
    const player =
      SCREENS.get(join("apple-look", "bookPlayer", "BookPlayer.tsx")) ?? ""
    expect(player).toMatch(/heading: "Chapters",\s*facts:/)
    expect(player).not.toMatch(/"Done"/)
    expect(
      SCREENS.get(join("apple-look", "bookPlayer", "BookButtons.tsx")),
    ).toContain('chapters ? "Close Chapters" : "Chapters"')
  })

  it("has one way to a book's chapters that one can see: the button in the last row", () => {
    const bar =
      SCREENS.get(join("apple-look", "bookPlayer", "ChapterBar.tsx")) ?? ""
    expect(bar).not.toMatch(/chevron/i)
    // A tap on the name between "previous" and "next" still opens them.
    expect(bar).toMatch(/onPress=\{\(\) => \{\s*pick\(\)\s*onChapters\(\)/)
  })

  it("names the open panel of both players alike where the words stand beside it", () => {
    const panel =
      SCREENS.get(join("apple-look", "player", "PlayerPanel.tsx")) ?? ""
    expect(panel).toMatch(
      /\{apart \? \(\s*<>\s*<View className="flex-1">\{heading\}<\/View>/,
    )
    expect(panel.match(/<HeadWords\b/g)).toHaveLength(1)
  })

  it("says that a book is missing or broken as every page does, with Close at its place", () => {
    const books = (name: string) =>
      SCREENS.get(join("apple-look", "bookPlayer", `${name}.tsx`)) ?? ""
    expect(books("BookTrouble")).toMatch(
      /<PlayerStage\b[\s\S]*close=\{<CloseButton\b[\s\S]*<EmptyState\b/,
    )
    expect(books("BookPlayer")).toMatch(/<BookTrouble\s+problem="broken"/)
    expect(books("BookPlayerPage")).toMatch(/<BookTrouble\s+problem="missing"/)
    // What is gone has one way on, and it is not "Try Again".
    expect(books("BookTrouble")).toContain('label: "Go to Library"')
  })

  it("draws the chapters of both players as the same plain rows, without switches", () => {
    const books =
      SCREENS.get(join("apple-look", "bookPlayer", "BookChapterList.tsx")) ?? ""
    for (const list of [code("ChapterList"), books]) {
      expect(list).toMatch(/<ChapterRow\b[\s\S]*?<Bars \/>/)
      expect(list).not.toMatch(/<Switch\b/)
    }
    // Skipping is in the held menu, a swipe and an action of VoiceOver.
    expect(code("ChapterList")).toMatch(
      /<EpisodeRowSwipe\b[\s\S]*?hold=[\s\S]*?accessibilityActions=/,
    )
    expect(shared("ChapterRow")).toMatch(/skipped \? \{ opacity: 0\.5 \}/)
    expect(shared("PlayingBars")).toMatch(/!useReducedMotion\(\) && moving/)
  })

  it("says under the last chapter, and not over the first, who made them", () => {
    expect(code("ChapterList")).toMatch(
      /chapters\.map\([\s\S]*?\{MADE_CHAPTERS_NOTE\}\s*<\/Text>\s*\) : null\}\s*<\/ScrollView>/,
    )
  })
})
