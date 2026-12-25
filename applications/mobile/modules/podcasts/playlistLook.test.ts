// LOFI-FORK: the podcasts section's playlists (see FORK.md).
import { describe, expect, it } from "vitest"

import { type AdsInfo, type DownloadInfo, type TranscriptInfo } from "./index"
import { type StoredEpisode } from "./library"
import { type PlaylistEntry } from "./manualPlaylist"
import {
  bookmarkFacts,
  downloadFacts,
  downloadLine,
  entryDetails,
  entryLabel,
  episodeCount,
  fourCovers,
  listFacts,
  playlistLine,
  playlistSymbol,
} from "./playlistLook"
import { DEFAULT_RULES, type PlaylistRules } from "./playlistRules"

const NOW = new Date(2026, 11, 25, 12).getTime()

function entry(
  show: string | null,
  seconds: number | null,
  publishedAt: number | null = NOW,
): PlaylistEntry {
  return {
    episode: {
      title: "A talk",
      durationSeconds: seconds,
      publishedAt,
    } as StoredEpisode,
    show: show === null ? null : ({ title: show } as PlaylistEntry["show"]),
    inLibrary: false,
  }
}

describe("episodeCount", () => {
  it("counts episodes", () => {
    expect(episodeCount(0)).toBe("0 episodes")
    expect(episodeCount(1)).toBe("1 episode")
    expect(episodeCount(12)).toBe("12 episodes")
  })
})

describe("the facts under a list's title", () => {
  it("say how many episodes there are and how long they last together", () => {
    const lengths = [3600, 1500, null, 0].map((durationSeconds) => ({
      durationSeconds,
    }))
    expect(listFacts(lengths)).toBe("4 episodes · 1h 25m")
    expect(listFacts([{ durationSeconds: null }])).toBe("1 episode")
    expect(listFacts([])).toBe("")
  })

  it("say what bookmarks and downloads there are", () => {
    expect(bookmarkFacts(7, 3)).toBe("7 bookmarks · 3 episodes")
    expect(bookmarkFacts(1, 1)).toBe("1 bookmark · 1 episode")
    expect(bookmarkFacts(0, 0)).toBe("")
    expect(downloadFacts(13, "713 MB")).toBe("13 episodes · 713 MB")
    expect(downloadFacts(1, "")).toBe("1 episode")
    expect(downloadFacts(0, "")).toBe("")
  })
})

describe("downloadLine", () => {
  const done = { episodeId: "e", state: "done" } as const
  const file = {
    episodeId: "e",
    state: "downloaded",
    bytes: 49_000_000,
    updatedAt: 0,
  } as const
  const line = (
    transcript?: TranscriptInfo,
    ads?: AdsInfo,
    info: DownloadInfo = file,
  ) => downloadLine("5h ago", info, transcript, ads)

  it("says when it came out, how large it is and one thing more in short words", () => {
    expect(line()).toBe("5h ago · 49 MB")
    expect(line(done)).toBe("5h ago · 49 MB · Transcript")
    expect(line(done, { episodeId: "e", state: "found", count: 2 })).toBe(
      "5h ago · 49 MB · 2 ads found",
    )
    expect(line(done, { episodeId: "e", state: "found", prepared: true })).toBe(
      "5h ago · 49 MB · Mac's marks",
    )
  })

  it("leaves the date out while something is under way, so that it can be read", () => {
    expect(line({ episodeId: "e", state: "transcribing", percent: 40 })).toBe(
      "49 MB · Transcribing 40%",
    )
    expect(line(done, { episodeId: "e", state: "waiting" })).toBe(
      "49 MB · Waiting to find ads",
    )
  })

  it("says how far the download has come", () => {
    expect(
      line(undefined, undefined, {
        episodeId: "e",
        state: "queued",
        updatedAt: 0,
      }),
    ).toBe("5h ago · Waiting to download")
  })
})

describe("fourCovers", () => {
  it("takes the first four different covers", () => {
    expect(fourCovers(["a", "b", "a", null, "c", "d", "e"])).toEqual([
      "a",
      "b",
      "c",
      "d",
    ])
    expect(fourCovers([null])).toEqual([])
  })
})

describe("entryDetails", () => {
  it("joins the date and the length as Up Next does, leaving out what is not known", () => {
    expect(entryDetails(entry("The Show", 2700), NOW)).toBe("Today · 45m")
    expect(entryDetails(entry("The Show", null), NOW)).toBe("Today")
    expect(entryDetails(entry("The Show", 4500, null), NOW)).toBe("1h 15m")
    expect(entryDetails(entry(null, null, null), NOW)).toBe("")
  })
})

describe("entryLabel", () => {
  it("reads title, show, details and place", () => {
    expect(entryLabel(entry("The Show", 600), 1, 4, NOW)).toBe(
      "A talk, The Show, Today · 10 minutes, place 2 of 4",
    )
  })
})

describe("playlistLine", () => {
  it("joins the count and the rules", () => {
    expect(playlistLine(12, "Unplayed · Starred")).toBe(
      "12 episodes · Unplayed · Starred",
    )
    expect(playlistLine(1, "Filled by you")).toBe("1 episode · Filled by you")
  })
  it("leaves the count out until it is known", () => {
    expect(playlistLine(undefined, "Every episode")).toBe("Every episode")
  })
})

describe("playlistSymbol", () => {
  const smart = (rules: Partial<PlaylistRules>) =>
    playlistSymbol({ kind: "smart", rules: { ...DEFAULT_RULES, ...rules } })

  it("says what a smart playlist asks for first", () => {
    expect(smart({ starredOnly: true, release: "week" })).toBe("star")
    expect(smart({ played: ["inProgress"] })).toBe("play.circle")
    expect(smart({ shorterThan: 20, played: ["unplayed"] })).toBe("timer")
    expect(smart({ longerThan: 60 })).toBe("hourglass")
    expect(smart({ release: "twoWeeks", played: ["unplayed"] })).toBe(
      "sparkles",
    )
    expect(smart({})).toBe("dot.radiowaves.right")
  })

  it("draws a list for a playlist filled by hand", () => {
    expect(playlistSymbol({ kind: "manual", rules: DEFAULT_RULES })).toBe(
      "music.note.list",
    )
  })
})
