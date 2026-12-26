// LOFI-FORK: the look of the show, preview, publisher and episode pages (see
// docs/POLISH-DESIGN.md, FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS } from "./lookRules"

function code(name: string) {
  return SCREENS.get(join("podcasts", `${name}.tsx`)) ?? ""
}

describe("the show and episode pages", () => {
  it.each(["PodcastShow", "PodcastEpisode"])(
    "%s says what is missing, and leaves the way back to the bar",
    (name) => {
      const empty = /<EmptyState\b[^]*?\n\s*\/>/.exec(code(name))?.[0]
      expect(empty).toMatch(/Not Found"/)
      expect(empty).not.toMatch(/"Back"/)
      // Only a page that could not be read has a next step.
      expect(empty).toMatch(/\{ tone: "error" as const, action: TRY_AGAIN \}/)
      expect(code(name)).toMatch(/<ScreenBar\b/)
    },
  )

  it("lets the line under an episode's buttons stay between two steps of the work", () => {
    // From the download to the transcript nothing is said for a moment, and the notes under the
    // line would jump up and down again.
    const line = code("EpisodeStatusLine")
    expect(line).toMatch(/setTimeout\([^]*words === "" \? STAYS : 0,?\s*\)/)
    expect(line).toMatch(/words === "" \? kept : \{ words, spoken \}/)
    expect(code("EpisodeBody")).toMatch(
      /<EpisodeStatusLine key=\{episode\.id\} episodeId=\{episode\.id\} \/>/,
    )
  })

  it("says in the middle of its half that an episode is gone", () => {
    expect(code("PaneScroll")).toMatch(/flexGrow: 1/)
  })

  it.each(["PodcastShow", "PodcastPreview"])(
    "%s is in the cover's colour, with two halves on the open phone",
    (name) => {
      expect(code(name)).toMatch(/useCoverColors\(/)
      expect(code(name)).toMatch(
        /<ToneProvider cover=\{dark \? page : null\}>\s*<Halves left=\{<ShowPane /,
      )
    },
  )

  it("melts the show's picture into the page, and blurs nothing", () => {
    expect(code("ShowPicture")).toMatch(
      /linear-gradient\(180deg, \$\{steps\}\)/,
    )
    expect(code("ShowPicture")).not.toMatch(/blur/i)
  })

  it("leaves an episode's row still under the finger, as Apple's rows are", () => {
    // The new look of the rows: the page or the other half answers, not the row.
    expect(code("EpisodeRow")).not.toMatch(/PressableScale|active:/)
    expect(code("EpisodeRow")).toMatch(/onPress=\{timedPress\(/)
  })

  it("has one main pill and one round button at the top", () => {
    expect(code("ShowHeader").match(/<ShowHeadButtons\b/g)).toHaveLength(1)
    expect(code("ShowHeadButtons").match(/<MainPill\b/g)).toHaveLength(1)
    // The plus to follow, and in its place the downloads of a followed show.
    expect(code("ShowHeadButtons")).toMatch(
      /\{onFollow \? \(\s*<RoundButton\b[^]*?\) : \S+ \? null : \(\s*<NewDownloads\b/,
    )
  })

  it("writes the show's name only where there is no cover, and always says it", () => {
    expect(code("ShowHeader")).not.toMatch(/>\s*\{show\.title\}\s*</)
    expect(code("ShowHeader")).toMatch(
      /accessibilityRole="header"\s+accessibilityLabel=\{show\.title\}/,
    )
    expect(code("ShowPicture")).toMatch(/<NoPicture\b/)
  })

  it("heads the preview's episodes like the show's", () => {
    expect(code("PodcastPreview")).toMatch(/<EpisodesHeading\b/)
    expect(code("ShowEpisodes")).toMatch(/<EpisodesHeading\b/)
  })

  it("has one pill for an episode, and no box around its notes", () => {
    expect(code("EpisodeActions").match(/<MainPill\b/g)).toHaveLength(1)
    expect(code("EpisodeBody")).not.toMatch(/bg-secondary|tone\.card/)
    expect(code("EpisodeNotes")).not.toMatch(/bg-secondary|tone\.card/)
  })

  it("keeps an episode's buttons in one row, whatever the pill says", () => {
    // "2h 41m left" is too wide beside three circles, so the pill gives way. Only very large text
    // starts a second row.
    expect(code("EpisodeActions")).toMatch(
      /flexShrink: 1 \}\}>\s*<MainPill\s+snug\b/,
    )
    expect(code("EpisodeActions").match(/flex-wrap/g)).toHaveLength(1)
    expect(code("EpisodeActions")).toMatch(/bigWords \? "flex-wrap" : ""/)
  })

  it("shows an episode beside the list it came from, and changes it in place", () => {
    expect(code("PodcastEpisode")).toMatch(
      /<Halves left=\{<EpisodeInPane \{\.\.\.page\} \/>\}>\s*\{beside \? \(\s*<ListBeside/,
    )
    expect(code("PodcastEpisode")).toMatch(
      /router\.setParams\(\{ id: next \}\)/,
    )
  })

  it("lets no scroll view of a left half reach up into the bar", () => {
    // iOS lays a blurred band with a hard edge over it there.
    expect(code("PaneScroll")).toMatch(
      /marginTop: barHeight, overflow: "visible"/,
    )
    for (const name of ["ShowHeader", "EpisodePane"]) {
      expect(code(name)).toMatch(/<PaneScroll\b/)
      expect(code(name)).not.toMatch(/<ScrollView\b/)
    }
  })

  it("keeps the search field above the keyboard when the phone folds while one types", () => {
    // The field's row stands elsewhere in the other size, and the keyboard covered it.
    expect(code("ShowSearch")).toMatch(
      /top\.current = y\s+if \(typing && moved\) bringUp\(false\)/,
    )
  })

  it("shades the clock and the buttons where iOS's own shade is off", () => {
    // `useClearTop` turns it off on an iPhone Duo, whose upright open screen has them on top.
    const clear = [...SCREENS].filter(([, text]) =>
      /useClearTop\(\)/.test(text),
    )
    expect(clear.length).toBeGreaterThan(3)
    for (const [name, text] of clear) {
      expect(text, name).toMatch(/<(Page)?TopShade\b/)
    }
  })
})
