// LOFI-FORK: the podcasts section's Up Next rows (see FORK.md).
import { describe, expect, it } from "vitest"

import type { UpNextItem } from "./index"
import {
  queueDateWords,
  queueDownloadAction,
  queueDownloadTarget,
  queueDownloadWords,
  queueMetaText,
  queueTimeWords,
} from "./queueLook"

// Thursday, 24 December 2026, at noon in the phone's time zone.
const now = new Date(2026, 11, 24, 12).getTime()
const on = (year: number, month: number, day: number, hour = 12) =>
  new Date(year, month - 1, day, hour).getTime()

const item = (over: Partial<UpNextItem> = {}): UpNextItem => ({
  id: "a",
  showId: "show",
  url: "https://cdn.example.com/a.mp3",
  type: "audio/mpeg",
  title: "Episode a",
  showTitle: "The Show",
  artworkUrl: "https://cdn.example.com/a.jpg",
  duration: 780,
  position: 0,
  ...over,
})

describe("queueDateWords", () => {
  it("names the last week by day", () => {
    expect(queueDateWords(on(2026, 12, 24, 1), now)).toBe("Today")
    expect(queueDateWords(on(2026, 12, 23, 23), now)).toBe("Yesterday")
    expect(queueDateWords(on(2026, 12, 22), now)).toBe("Tuesday")
    expect(queueDateWords(on(2026, 12, 18), now)).toBe("Friday")
  })
  it("writes the date after a week, with the year when it is another one", () => {
    expect(queueDateWords(on(2026, 12, 17), now)).toBe("December 17")
    expect(queueDateWords(on(2025, 11, 17), now)).toBe("Nov 17, 2025")
  })
  it("writes a date ahead of now as a date, and nothing with none", () => {
    expect(queueDateWords(on(2026, 12, 26), now)).toBe("December 26")
    expect(queueDateWords(null, now)).toBe("")
    expect(queueDateWords(Number.NaN, now)).toBe("")
  })
})

describe("queueTimeWords", () => {
  it("says the length of an episode not yet started", () => {
    expect(queueTimeWords(item())).toBe("13m")
    expect(queueTimeWords(item({ duration: 3780 }))).toBe("1h 3m")
  })
  it("keeps that length at every speed, as the cards and the other rows do", () => {
    expect(queueTimeWords(item({ duration: 1800 }), 2)).toBe("30m")
  })
  it("says what is left of a started one, at its speed", () => {
    expect(queueTimeWords(item({ position: 300 }))).toBe("8m left")
    expect(queueTimeWords(item({ duration: 3600, position: 600 }), 2)).toBe(
      "25m left",
    )
  })
  it("says nothing without a length or with nothing left", () => {
    expect(queueTimeWords(item({ duration: null }))).toBe("")
    expect(queueTimeWords(item({ position: 780 }))).toBe("")
  })
})

describe("queueMetaText", () => {
  const stored = { publishedAt: on(2026, 11, 17) }
  it("puts the date before the time", () => {
    expect(queueMetaText(item(), stored, 1, now)).toBe("November 17 · 13m")
  })
  it("names the show for an episode the library does not have", () => {
    expect(queueMetaText(item(), null, 1, now)).toBe("The Show · 13m")
    expect(queueMetaText(item(), { publishedAt: null }, 1, now)).toBe(
      "The Show · 13m",
    )
  })
  it("says only the time while the episode is being read", () => {
    expect(queueMetaText(item(), undefined, 1, now)).toBe("13m")
  })
  it("leaves out what is not known", () => {
    expect(queueMetaText(item({ duration: null }), stored, 1, now)).toBe(
      "November 17",
    )
  })
})

describe("queue downloads", () => {
  it("downloads, cancels, removes or tries again", () => {
    expect(queueDownloadAction("a", undefined)).toBe("download")
    expect(queueDownloadAction("a", "queued")).toBe("cancel")
    expect(queueDownloadAction("a", "downloading")).toBe("cancel")
    expect(queueDownloadAction("a", "downloaded")).toBe("delete")
    expect(queueDownloadAction("a", "failed")).toBe("retry")
  })
  it("offers nothing for a preview episode or an added file", () => {
    expect(queueDownloadAction("preview:a", undefined)).toBeNull()
    expect(queueDownloadAction("file-a", "downloaded")).toBeNull()
  })
  it("words a state for VoiceOver", () => {
    expect(queueDownloadWords("downloaded")).toBe("Downloaded")
    expect(queueDownloadWords("queued")).toBe("Waiting to download")
    expect(queueDownloadWords(undefined)).toBe("")
  })
  it("maps a queue item to what a download takes", () => {
    expect(queueDownloadTarget(item())).toEqual({
      id: "a",
      showId: "show",
      title: "Episode a",
      audioUrl: "https://cdn.example.com/a.mp3",
      audioType: "audio/mpeg",
      imageUrl: "https://cdn.example.com/a.jpg",
    })
  })
  it("takes the stored show for a queue saved without one", () => {
    const old = item({ showId: null, artworkUrl: null })
    expect(queueDownloadTarget(old, "stored")).toMatchObject({
      showId: "stored",
      imageUrl: null,
    })
    expect(queueDownloadTarget(old).showId).toBe("")
  })
})
