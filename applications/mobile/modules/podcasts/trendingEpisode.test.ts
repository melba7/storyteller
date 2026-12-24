// LOFI-FORK: the podcasts section's trending episodes (see FORK.md).
import { describe, expect, it } from "vitest"

import { type PodcastFeedData } from "./index"
import { previewFromFeed } from "./preview"
import { type ChartEpisode } from "./topEpisodes"
import { chartPreview, trendingLine } from "./trendingEpisode"

const HOUR = 3_600_000
const NOW = Date.parse("2026-12-24T06:00:00Z")

const episode: ChartEpisode = {
  episodeId: "1000801585453",
  title: "MISSING: Lisa Jameson",
  showId: "1322200189",
  showName: "Crime Junkie",
  imageUrl: "https://example.com/cj.png",
  feedUrl: "https://feeds.test/cj",
  explicit: false,
  publishedAt: NOW - 20 * HOUR,
  durationSeconds: 3 * 3600 + 33 * 60,
  guid: "cj-1",
  audioUrl: "https://audio.test/cj-1.mp3",
}

describe("trendingLine", () => {
  it("says how long ago and how long, as Apple's rows do", () => {
    expect(trendingLine(episode, NOW)).toBe("20h ago · 3 h 33 min")
    expect(
      trendingLine({ ...episode, publishedAt: NOW - 30 * HOUR }, NOW),
    ).toBe("1d ago · 3 h 33 min")
  })

  it("leaves out what is unknown, and says the show's name with nothing known", () => {
    expect(trendingLine({ ...episode, durationSeconds: null }, NOW)).toBe(
      "20h ago",
    )
    expect(
      trendingLine(
        { ...episode, publishedAt: null, durationSeconds: null },
        NOW,
      ),
    ).toBe("Crime Junkie")
    // A list saved before the details were read has no such fields at all.
    const bare: ChartEpisode = { ...episode }
    delete bare.publishedAt
    delete bare.durationSeconds
    expect(trendingLine(bare, NOW)).toBe("Crime Junkie")
  })
})

describe("chartPreview", () => {
  it("gives the same ids the show's preview gives the episode", () => {
    const feed = {
      title: "Crime Junkie",
      description: "",
      episodes: [
        {
          guid: "cj-1",
          title: "MISSING: Lisa Jameson",
          notes: "",
          audioUrl: "https://audio.test/cj-1.mp3",
          audioType: "audio/mpeg",
          transcripts: [],
          people: [],
        },
      ],
    } as unknown as PodcastFeedData
    const fromFeed = previewFromFeed(episode.feedUrl, feed)
    const made = chartPreview(episode)
    expect(made?.episode.id).toBe(fromFeed.episodes[0]!.id)
    expect(made?.show.id).toBe(fromFeed.show.id)
    expect(made?.episode).toMatchObject({
      showId: fromFeed.show.id,
      audioUrl: "https://audio.test/cj-1.mp3",
      durationSeconds: 3 * 3600 + 33 * 60,
      played: false,
      positionSeconds: 0,
    })
    expect(made?.show.title).toBe("Crime Junkie")
  })

  it("is null without the guid or the audio address", () => {
    expect(chartPreview({ ...episode, guid: null })).toBeNull()
    expect(chartPreview({ ...episode, audioUrl: null })).toBeNull()
  })
})
