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
    "%s says what is missing, with a way back",
    (name) => {
      expect(code(name)).toMatch(/<EmptyState\b/)
      expect(code(name)).toMatch(/label: "Back"/)
    },
  )

  it.each(["PodcastShow", "PodcastPreview"])(
    "%s is in the cover's colour, with two halves on the open phone",
    (name) => {
      expect(code(name)).toMatch(/useCoverColors\(/)
      expect(code(name)).toMatch(
        /<ToneProvider cover=\{dark \? page : null\}>\s*<Halves left=\{<ShowPane /,
      )
    },
  )

  it("leaves an episode's row still under the finger, as Apple's rows are", () => {
    // The new look of the rows: the page or the other half answers, not the row.
    expect(code("EpisodeRow")).not.toMatch(/PressableScale|active:/)
    expect(code("EpisodeRow")).toMatch(/onPress=\{timedPress\(/)
  })

  it("melts the show's picture into the page, and blurs nothing", () => {
    expect(code("ShowPicture")).toMatch(
      /linear-gradient\(180deg, \$\{steps\}\)/,
    )
    expect(code("ShowPicture")).not.toMatch(/blur/i)
  })

  it("has one main pill and one round button at the top", () => {
    expect(code("ShowHeader").match(/<MainPill\b/g)).toHaveLength(1)
    // Two in the code, for following and for followed, and one on the page.
    expect(code("ShowHeader")).toMatch(
      /\{onFollow \? \(\s*<RoundButton\b[^]*?\) : \(\s*<RoundButton\b/,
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
})
