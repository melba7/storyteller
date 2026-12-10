// LOFI-FORK: the podcasts section's automatic downloads and clean-up (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import {
  type AutomaticSettings,
  DAY_MS,
  DEFAULT_SETTINGS,
  FOREGROUND_GAP_MS,
  type NewEpisode,
  downloadsToDelete,
  episodesForUpNext,
  episodesToDownload,
  episodesToNotify,
  newEpisodes,
  parseSettings,
  refreshDue,
  waitAtMost,
  serializeSettings,
  mergeFollowUps,
  parseFollowUps,
} from "./automatic"
import type { FetchedEpisode } from "./library"

const added = (
  id: string,
  showId: string,
  publishedAt: number | null,
): NewEpisode => ({
  id,
  showId,
  publishedAt,
  audioUrl: `https://cdn.example.com/${id}.mp3`,
  audioType: "audio/mpeg",
})

describe("episodesToDownload", () => {
  it("takes the newest new episode of each show", () => {
    const picked = episodesToDownload(
      [
        added("a1", "A", 100),
        added("a2", "A", 300),
        added("a3", "A", 200),
        added("b1", "B", 50),
      ],
      DEFAULT_SETTINGS,
    )
    expect(picked.map((e) => e.id).sort()).toEqual(["a2", "b1"])
  })

  it("has nothing for a show with nothing new, and nothing when nothing was added", () => {
    expect(episodesToDownload([], DEFAULT_SETTINGS)).toEqual([])
    const picked = episodesToDownload([added("a1", "A", 1)], DEFAULT_SETTINGS)
    expect(picked.map((e) => e.showId)).toEqual(["A"])
  })

  it("has nothing when the setting is off", () => {
    expect(
      episodesToDownload([added("a1", "A", 1)], {
        ...DEFAULT_SETTINGS,
        downloadNew: false,
      }),
    ).toEqual([])
  })

  it("counts an undated episode as older than a dated one", () => {
    expect(
      episodesToDownload(
        [added("u", "A", null), added("d", "A", 5)],
        DEFAULT_SETTINGS,
      ).map((e) => e.id),
    ).toEqual(["d"])
    expect(
      episodesToDownload(
        [added("u1", "A", null), added("u2", "A", null)],
        DEFAULT_SETTINGS,
      ).map((e) => e.id),
    ).toEqual(["u1"])
  })

  it("skips a show whose own switch is off", () => {
    const picked = episodesToDownload(
      [added("a1", "A", 1), added("b1", "B", 1)],
      DEFAULT_SETTINGS,
      new Map([["A", false]]),
    )
    expect(picked.map((e) => e.id)).toEqual(["b1"])
  })

  it("keeps what the download needs", () => {
    expect(
      episodesToDownload([added("a1", "A", 1)], DEFAULT_SETTINGS)[0],
    ).toEqual(added("a1", "A", 1))
  })
})

describe("newEpisodes", () => {
  const fetched = (
    guid: string,
    publishedAt: number | null,
  ): FetchedEpisode => ({
    guid,
    title: guid,
    publishedAt,
    durationSeconds: null,
    notes: "",
    audioUrl: `https://cdn.example.com/${guid}.mp3`,
    audioType: "audio/mpeg",
    audioBytes: null,
    imageUrl: null,
    season: null,
    number: null,
    transcriptUrl: null,
    transcriptType: null,
    people: [],
    chaptersUrl: null,
  })

  const stored = (publishedAt: number | null) => ({ publishedAt })
  const NOW = 1000
  const DAY = 86_400_000

  it("pairs each inserted episode with the id it was saved under", () => {
    expect(
      newEpisodes(
        "S",
        [fetched("x", 10), fetched("y", 20)],
        ["id1", "id2"],
        [stored(5)],
        NOW,
      ).map((e) => [e.id, e.publishedAt, e.audioUrl]),
    ).toEqual([
      ["id1", 10, "https://cdn.example.com/x.mp3"],
      ["id2", 20, "https://cdn.example.com/y.mp3"],
    ])
  })

  it("has nothing when nothing was inserted", () => {
    expect(newEpisodes("S", [], [], [stored(1)], NOW)).toEqual([])
  })

  it("counts only episodes newer than the newest stored one", () => {
    const picked = newEpisodes(
      "S",
      [fetched("old", 50), fetched("same", 100), fetched("new", 101)],
      ["i1", "i2", "i3"],
      [stored(100), stored(40), stored(null)],
      NOW,
    )
    expect(picked.map((e) => e.id)).toEqual(["i3"])
  })

  it("counts nothing as new on a show's first refresh, and nothing undated", () => {
    expect(newEpisodes("S", [fetched("a", 10)], ["i1"], [], NOW)).toEqual([])
    expect(
      newEpisodes("S", [fetched("u", null)], ["i1"], [stored(5)], NOW),
    ).toEqual([])
  })

  it("counts a dated episode when the stored ones have no dates", () => {
    expect(
      newEpisodes("S", [fetched("a", 10)], ["i1"], [stored(null)], NOW).map(
        (e) => e.id,
      ),
    ).toEqual(["i1"])
  })

  it("ignores a stored date far in the future when finding the newest", () => {
    const picked = newEpisodes(
      "S",
      [fetched("new", 500)],
      ["i1"],
      [stored(100), stored(NOW + 365 * DAY)],
      NOW,
    )
    expect(picked.map((e) => e.id)).toEqual(["i1"])
  })

  it("still counts a stored date up to a day ahead", () => {
    const picked = newEpisodes(
      "S",
      [fetched("new", 500)],
      ["i1"],
      [stored(100), stored(NOW + DAY / 2)],
      NOW,
    )
    expect(picked).toEqual([])
  })
})

describe("episodesToNotify", () => {
  it("keeps episodes of shows whose own notify switch is on", () => {
    const list = [added("a", "A", 1), added("b", "B", 2), added("c", "C", 3)]
    const picked = episodesToNotify(
      list,
      new Map([
        ["A", true],
        ["B", false],
      ]),
    )
    expect(picked.map((e) => e.id)).toEqual(["a"])
  })
})

describe("downloadsToDelete", () => {
  const now = 10 * DAY_MS
  const on = DEFAULT_SETTINGS
  const ep = (
    id: string,
    played: boolean,
    lastPlayedAt: number | null,
    downloadedAt: number | null = null,
  ) => ({ id, played, lastPlayedAt, downloadedAt })

  it("deletes a played download last played more than a day ago", () => {
    expect(
      downloadsToDelete([ep("a", true, now - DAY_MS - 1)], now, null, on),
    ).toEqual(["a"])
  })

  it("keeps a played download that is recent, even at exactly a day", () => {
    expect(
      downloadsToDelete([ep("a", true, now - 1000)], now, null, on),
    ).toEqual([])
    expect(
      downloadsToDelete([ep("a", true, now - DAY_MS)], now, null, on),
    ).toEqual([])
  })

  it("keeps an unplayed download, however old its last play", () => {
    expect(
      downloadsToDelete([ep("a", false, now - 5 * DAY_MS)], now, null, on),
    ).toEqual([])
  })

  it("never deletes the episode loaded in the player", () => {
    expect(
      downloadsToDelete(
        [ep("a", true, now - 5 * DAY_MS), ep("b", true, now - 5 * DAY_MS)],
        now,
        "a",
        on,
      ),
    ).toEqual(["b"])
  })

  it("keeps a played download that is in Up Next", () => {
    // Played and put back in Up Next: the download ahead would only fetch it again.
    const queued = new Set(["a"])
    expect(
      downloadsToDelete(
        [ep("a", true, now - 5 * DAY_MS), ep("b", true, now - 5 * DAY_MS)],
        now,
        null,
        on,
        queued,
      ),
    ).toEqual(["b"])
  })

  it("keeps a played episode that was downloaded again after the listen", () => {
    // Played three days ago, fetched an hour ago for the next listen: not for deleting yet.
    const fresh = ep("a", true, now - 3 * DAY_MS, now - 60 * 60 * 1000)
    expect(downloadsToDelete([fresh], now, null, on)).toEqual([])
    // The same file fetched before the listen is deleted as before.
    const before = ep("b", true, now - 3 * DAY_MS, now - 4 * DAY_MS)
    expect(downloadsToDelete([before], now, null, on)).toEqual(["b"])
  })

  it("deletes an episode downloaded again once a day has passed since", () => {
    const old = ep("a", true, now - 3 * DAY_MS, now - DAY_MS - 1)
    expect(downloadsToDelete([old], now, null, on)).toEqual(["a"])
    const edge = ep("b", true, now - 3 * DAY_MS, now - DAY_MS)
    expect(downloadsToDelete([edge], now, null, on)).toEqual([])
  })

  it("keeps a played download with no last-played time", () => {
    expect(downloadsToDelete([ep("a", true, null)], now, null, on)).toEqual([])
  })

  it("deletes nothing when the setting is off", () => {
    const off: AutomaticSettings = { ...on, deletePlayed: false }
    expect(downloadsToDelete([ep("a", true, 0)], now, null, off)).toEqual([])
  })
})

describe("refreshDue", () => {
  const now = 1_000_000_000
  it("is due the first time", () => {
    expect(refreshDue(null, now)).toBe(true)
  })
  it("waits 30 minutes between refreshes", () => {
    expect(refreshDue(now - FOREGROUND_GAP_MS + 1, now)).toBe(false)
    expect(refreshDue(now - FOREGROUND_GAP_MS, now)).toBe(true)
    expect(refreshDue(now - 1000, now)).toBe(false)
  })
  it("is due when the saved time is in the future (the clock moved)", () => {
    expect(refreshDue(now + 5000, now)).toBe(true)
  })
})

describe("settings", () => {
  it("are all on by default", () => {
    expect(parseSettings(null)).toEqual({
      downloadNew: true,
      deletePlayed: true,
      copiesOnMobileData: true,
    })
  })
  it("round trip", () => {
    const settings = {
      downloadNew: false,
      deletePlayed: true,
      copiesOnMobileData: false,
    }
    expect(parseSettings(serializeSettings(settings))).toEqual(settings)
  })
  it("fall back to the defaults for broken or partial values", () => {
    expect(parseSettings("nope")).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings("null")).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings('{"downloadNew":false}')).toEqual({
      downloadNew: false,
      deletePlayed: true,
      copiesOnMobileData: true,
    })
    expect(parseSettings('{"downloadNew":"yes"}')).toEqual(DEFAULT_SETTINGS)
  })
})

describe("episodesForUpNext", () => {
  const modes = new Map<string, "off" | "top" | "bottom">([
    ["A", "top"],
    ["B", "bottom"],
    ["C", "off"],
  ])

  it("adds nothing for a show that is off or not listed", () => {
    expect(
      episodesForUpNext([added("c1", "C", 1), added("d1", "D", 1)], modes),
    ).toEqual([])
  })

  it("adds to the top newest first, so the oldest new episode ends up on top", () => {
    const picked = episodesForUpNext(
      [added("a1", "A", 100), added("a2", "A", 300), added("a3", "A", 200)],
      modes,
    )
    expect(picked.map((p) => p.episode.id)).toEqual(["a2", "a3", "a1"])
    expect(picked.every((p) => p.place === "next")).toBe(true)
  })

  it("adds to the bottom oldest first", () => {
    const picked = episodesForUpNext(
      [added("b2", "B", 300), added("b1", "B", 100), added("bu", "B", null)],
      modes,
    )
    expect(picked.map((p) => p.episode.id)).toEqual(["bu", "b1", "b2"])
    expect(picked.every((p) => p.place === "last")).toBe(true)
  })

  it("does the top ones before the bottom ones", () => {
    const picked = episodesForUpNext(
      [added("b1", "B", 1), added("a1", "A", 2)],
      modes,
    )
    expect(picked.map((p) => p.place)).toEqual(["next", "last"])
  })
})

describe("follow-ups kept between runs", () => {
  const one = (id: string) => ({
    id,
    showId: "s1",
    publishedAt: 5,
    audioUrl: `https://x/${id}.mp3`,
    audioType: "audio/mpeg",
  })

  it("reads what was kept and shrugs off bad data", () => {
    expect(parseFollowUps(JSON.stringify([one("a"), { id: 3 }, "x"]))).toEqual([
      one("a"),
    ])
    expect(parseFollowUps("nope")).toEqual([])
    expect(parseFollowUps(null)).toEqual([])
    expect(parseFollowUps('{"a":1}')).toEqual([])
  })

  it("adds new episodes to the kept ones once each", () => {
    expect(mergeFollowUps([one("a")], [one("a"), one("b")])).toEqual([
      one("a"),
      one("b"),
    ])
  })
})

describe("waitAtMost", () => {
  it("gives back when the work is done, before the limit", async () => {
    vi.useFakeTimers()
    let done = false
    const waited = waitAtMost(
      new Promise<void>((resolve) => setTimeout(resolve, 1000)),
      25_000,
    ).then(() => {
      done = true
    })
    await vi.advanceTimersByTimeAsync(1000)
    await waited
    expect(done).toBe(true)
    vi.useRealTimers()
  })

  it("gives up at the limit when the work goes on", async () => {
    vi.useFakeTimers()
    let done = false
    const waited = waitAtMost(new Promise<void>(() => undefined), 25_000).then(
      () => {
        done = true
      },
    )
    await vi.advanceTimersByTimeAsync(24_999)
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await waited
    expect(done).toBe(true)
    vi.useRealTimers()
  })

  it("does not throw when the work fails", async () => {
    await expect(
      waitAtMost(Promise.reject(new Error("no")), 25_000),
    ).resolves.toBeUndefined()
  })
})
