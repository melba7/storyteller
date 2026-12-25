// LOFI-FORK: the second look round on the show, preview and episode pages (see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS } from "./lookRules"

function code(name: string) {
  return SCREENS.get(join("podcasts", `${name}.tsx`)) ?? ""
}

describe("the show and episode pages", () => {
  it.each(["PodcastShow", "PodcastEpisode"])(
    "%s says what is missing, with a way back",
    (name) => {
      expect(code(name)).toMatch(/<EmptyState\b/)
      expect(code(name)).toMatch(/label: "Back"/)
    },
  )

  it.each(["ShowHeader", "EpisodeActions"])(
    "%s springs its round buttons",
    (name) => {
      expect(code(name)).toMatch(/<PressableScale\b/)
      expect(code(name)).not.toMatch(/active:opacity/)
    },
  )

  it("leaves an episode's row still under the finger, as Apple's rows are", () => {
    // The new look of the rows: the page or the other half answers, not the row.
    expect(code("EpisodeRow")).not.toMatch(/PressableScale|active:/)
    expect(code("EpisodeRow")).toMatch(/onPress=\{timedPress\(/)
  })

  it("holds an episode's notes and people in one card", () => {
    expect(code("PodcastEpisode")).toMatch(
      /bg-secondary[^"]*rounded-3xl[\s\S]*<LinkedNotes\b[\s\S]*<EpisodePeople\b[\s\S]*?<\/View>\s*<EpisodeChapters\b/,
    )
  })

  it("writes the show's name under its picture", () => {
    expect(code("ShowHeader")).toMatch(
      /accessibilityRole="header"\s*>\s*\{show\.title\}\s*<\/Text>/,
    )
  })

  it("heads the preview's episodes as every page does", () => {
    expect(code("PodcastPreview")).toMatch(/<SectionHeader title="Episodes"/)
  })
})
