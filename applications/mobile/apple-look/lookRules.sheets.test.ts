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
    expect(code("SleepTimerSheet")).toMatch(
      /<HalfSheet\b[\s\S]*<SleepPanel\b[\s\S]*onOwn=/,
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

  it("leads the sleep choices with one's own minutes and ends with turning the timer off", () => {
    expect(shared("SleepPanel")).toMatch(
      /<OwnMinutes\b[\s\S]*rowsOf\(minutes[\s\S]*ends\.map[\s\S]*title="Turn Off"/,
    )
  })

  it("moves the speed by one step with VoiceOver, and with buttons only where a finger cannot", () => {
    const panel = shared("SpeedPanel")
    expect(panel).toMatch(
      /accessibilityRole="adjustable"[\s\S]*\bstep\(actionName[\s\S]*<Slider\b/,
    )
    expect(panel).toContain("const fine = !fingerCanStep(range)")
    expect(panel.match(/\{fine \? \(\s*<Step\b/g)).toHaveLength(2)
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
      [join("podcasts", "usePlayerSleep.ts"), /other: .*"\/podcasts\/sleep"/],
      [books, /other: .*openBookSpeed\(/],
      [books, /other: openSleep/],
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
