// LOFI-FORK: the podcasts section's smart playlists (see FORK.md).
import { describe, expect, it } from "vitest"

import { listColumns } from "./episodeSql"
import {
  AUTO_DOWNLOAD_LIMIT,
  DEFAULT_RULES,
  PLAYLIST_PAGE_LIMIT,
  type PlaylistRules,
  type PlaylistSort,
  describeRules,
  rulesUnderTitle,
  filterDownloaded,
  followedOnly,
  parseRules,
  parseSort,
  playlistCountQuery,
  playlistDownloads,
  playlistIdsQuery,
  playlistQuery,
  rulePills,
  serializeRules,
} from "./playlistRules"
import {
  addEpisode,
  addShow,
  openTestDatabase,
  queryPlan,
} from "./testDatabase"

const DAY = 24 * 60 * 60 * 1000
const NOW = 100 * DAY

function rules(patch: Partial<PlaylistRules>): PlaylistRules {
  return { ...DEFAULT_RULES, ...patch }
}

/** The ids the rules pick from a small library, in order. */
function pick(
  patch: Partial<PlaylistRules>,
  sort: PlaylistSort = "newest",
  limit = PLAYLIST_PAGE_LIMIT,
) {
  const db = openTestDatabase()
  addShow(db, "s1")
  addShow(db, "s2")
  addEpisode(db, {
    id: "fresh",
    show_id: "s1",
    published_at: NOW - 2 * 3600_000,
    duration_seconds: 600,
  })
  addEpisode(db, {
    id: "week",
    show_id: "s1",
    published_at: NOW - 5 * DAY,
    duration_seconds: 3600,
    position_seconds: 100,
  })
  addEpisode(db, {
    id: "old",
    show_id: "s2",
    published_at: NOW - 60 * DAY,
    duration_seconds: 7200,
    played: 1,
  })
  addEpisode(db, { id: "undated", show_id: "s2" })
  addEpisode(db, {
    id: "starred",
    show_id: "s2",
    published_at: NOW - 10 * DAY,
    duration_seconds: 1800,
    starred_at: 5,
  })
  addEpisode(db, {
    id: "gone",
    show_id: "s1",
    published_at: NOW - 1000,
    duration_seconds: 600,
    archived: 1,
  })
  const { sql, params } = playlistQuery(rules(patch), sort, NOW, limit)
  return db
    .prepare(sql)
    .all(...params)
    .map((row) => String((row as { id: string }).id))
}

describe("playlistIdsQuery", () => {
  it("has the same WHERE, params and order as the full query, and only the id and played", () => {
    for (const sort of ["newest", "oldest", "shortest", "longest"] as const) {
      const patch = { showIds: ["s1", "s2"], played: ["unplayed" as const] }
      const full = playlistQuery(rules(patch), sort, NOW, 9)
      const ids = playlistIdsQuery(rules(patch), sort, NOW)
      expect(`${ids.sql} LIMIT 9`).toBe(
        full.sql.replace(listColumns(), "id, played"),
      )
      expect(ids.params).toEqual(full.params)
    }
  })

  it("picks the same episodes in the same order", () => {
    const db = openTestDatabase()
    addShow(db, "s1")
    addEpisode(db, { id: "a", show_id: "s1", published_at: NOW - 3 })
    addEpisode(db, { id: "b", show_id: "s1", published_at: NOW - 1 })
    const { sql, params } = playlistIdsQuery(rules({}), "newest", NOW)
    expect(db.prepare(sql).all(...params)).toEqual([
      { id: "b", played: 0 },
      { id: "a", played: 0 },
    ])
  })

  it("reads the table once when no rule narrows the episodes down", () => {
    // Nearly every episode is not archived, so walking an index that holds `archived` and
    // then fetching each row is slower than one pass over the table.
    const db = openTestDatabase()
    for (const patch of [{}, { starredOnly: true }, { shorterThan: 20 }]) {
      const { sql } = playlistIdsQuery(rules(patch), "newest", NOW)
      expect(queryPlan(db, sql)).toMatch(/^SCAN episodes \|/)
    }
  })

  it("finds a release window's episodes through the index of the newest", () => {
    const { sql } = playlistIdsQuery(rules({ release: "week" }), "newest", NOW)
    expect(queryPlan(openTestDatabase(), sql)).toContain(
      "INDEX episodes_latest",
    )
  })
})

describe("playlistQuery with a limit", () => {
  it("reads only the first rows of the playlist's order", () => {
    expect(pick({}, "newest", 2)).toEqual(["fresh", "week"])
    expect(playlistQuery(rules({}), "newest", NOW, 2).sql).toMatch(/LIMIT 2$/)
  })
})

describe("playlistCountQuery", () => {
  it("counts the episodes the other queries take", () => {
    const db = openTestDatabase()
    addShow(db, "s1")
    addEpisode(db, { id: "a", show_id: "s1", published_at: NOW - 3 })
    addEpisode(db, { id: "b", show_id: "s1", played: 1 })
    addEpisode(db, { id: "c", show_id: "s1", archived: 1 })
    for (const patch of [
      {},
      { played: ["played" as const] },
      { release: "week" as const },
      { showIds: [] },
    ]) {
      const count = playlistCountQuery(rules(patch), NOW)
      const ids = playlistIdsQuery(rules(patch), "newest", NOW)
      expect(db.prepare(count.sql).get(...count.params)).toEqual({
        n: db.prepare(ids.sql).all(...ids.params).length,
      })
    }
  })
})

describe("playlistQuery", () => {
  it("takes every episode that is not archived, newest first, undated last", () => {
    expect(pick({})).toEqual(["fresh", "week", "starred", "old", "undated"])
  })

  it("takes only the chosen shows, and nothing when none is chosen", () => {
    expect(pick({ showIds: ["s2"] })).toEqual(["starred", "old", "undated"])
    expect(pick({ showIds: [] })).toEqual([])
  })

  it("takes the played states chosen", () => {
    expect(pick({ played: ["unplayed"] })).toEqual([
      "fresh",
      "starred",
      "undated",
    ])
    expect(pick({ played: ["inProgress"] })).toEqual(["week"])
    expect(pick({ played: ["played"] })).toEqual(["old"])
    expect(pick({ played: ["inProgress", "played"] })).toEqual(["week", "old"])
    expect(pick({ played: ["unplayed", "inProgress", "played"] })).toHaveLength(
      5,
    )
  })

  it("takes episodes inside the release window and leaves out undated ones", () => {
    expect(pick({ release: "day" })).toEqual(["fresh"])
    expect(pick({ release: "week" })).toEqual(["fresh", "week"])
    expect(pick({ release: "twoWeeks" })).toEqual(["fresh", "week", "starred"])
    expect(pick({ release: "month" })).toEqual(["fresh", "week", "starred"])
  })

  it("limits the length, leaving out episodes of unknown length", () => {
    expect(pick({ shorterThan: 20 })).toEqual(["fresh"])
    expect(pick({ longerThan: 45 })).toEqual(["week", "old"])
    expect(pick({ longerThan: 15, shorterThan: 45 })).toEqual(["starred"])
  })

  it("takes only starred episodes when asked", () => {
    expect(pick({ starredOnly: true })).toEqual(["starred"])
  })

  it("combines every rule", () => {
    expect(
      pick({
        showIds: ["s1"],
        played: ["unplayed", "inProgress"],
        release: "week",
        longerThan: 5,
      }),
    ).toEqual(["fresh", "week"])
  })

  it("sorts oldest, shortest and longest first", () => {
    expect(pick({}, "oldest")).toEqual([
      "old",
      "starred",
      "week",
      "fresh",
      "undated",
    ])
    expect(pick({}, "shortest")).toEqual([
      "fresh",
      "starred",
      "week",
      "old",
      "undated",
    ])
    expect(pick({}, "longest")).toEqual([
      "old",
      "week",
      "starred",
      "fresh",
      "undated",
    ])
  })
})

describe("parseRules", () => {
  it("reads what serializeRules wrote", () => {
    const wanted = rules({
      showIds: ["a"],
      played: ["unplayed", "played"],
      release: "week",
      shorterThan: 30,
      longerThan: 5,
      downloaded: "notDownloaded",
      starredOnly: true,
    })
    expect(parseRules(serializeRules(wanted))).toEqual(wanted)
  })

  it("falls back to the defaults for anything broken", () => {
    expect(parseRules(null)).toEqual(DEFAULT_RULES)
    expect(parseRules("{nope")).toEqual(DEFAULT_RULES)
    expect(parseRules("[1]")).toEqual(DEFAULT_RULES)
    expect(
      parseRules(
        JSON.stringify({
          release: "yesterday",
          played: ["x", "played"],
          shorterThan: -3,
          showIds: [1, "a"],
          downloaded: 4,
        }),
      ),
    ).toEqual(rules({ played: ["played"], showIds: ["a"] }))
  })

  it("reads a sort, with newest as the fallback", () => {
    expect(parseSort("longest")).toBe("longest")
    expect(parseSort("sideways")).toBe("newest")
  })
})

describe("filterDownloaded", () => {
  const episodes = [{ id: "a" }, { id: "b" }, { id: "c" }]
  const onPhone = new Set(["b"])

  it("keeps the downloaded, the not downloaded, or all", () => {
    expect(
      filterDownloaded(episodes, { downloaded: "downloaded" }, onPhone),
    ).toEqual([{ id: "b" }])
    expect(
      filterDownloaded(episodes, { downloaded: "notDownloaded" }, onPhone),
    ).toEqual([{ id: "a" }, { id: "c" }])
    expect(filterDownloaded(episodes, { downloaded: "any" }, onPhone)).toEqual(
      episodes,
    )
  })
})

describe("rulesUnderTitle", () => {
  it("does not say the title again", () => {
    const rules = { ...DEFAULT_RULES, played: ["inProgress" as const] }
    expect(rulesUnderTitle(rules, "In Progress")).toBeUndefined()
    expect(rulesUnderTitle(rules, "For the bus")).toBe("In progress")
  })
})

describe("describeRules", () => {
  it("says every episode for no rules", () => {
    expect(describeRules(DEFAULT_RULES)).toBe("Every episode")
  })

  it("lists what is asked for", () => {
    expect(
      describeRules(
        rules({
          played: ["unplayed"],
          release: "twoWeeks",
          starredOnly: true,
          showIds: ["a", "b"],
          shorterThan: 30,
        }),
      ),
    ).toBe("2 shows · Unplayed · Last 2 weeks · Under 30m · Saved")
  })
})

describe("rulePills", () => {
  it("has one pill for no rules", () => {
    expect(rulePills(DEFAULT_RULES)).toEqual(["Every episode"])
  })

  it("has one pill for each rule, in the order describeRules reads them", () => {
    expect(
      rulePills(rules({ played: ["unplayed"], starredOnly: true })),
    ).toEqual(["Unplayed", "Saved"])
  })
})

describe("followedOnly", () => {
  it("drops the shows that are no longer followed", () => {
    expect(
      followedOnly(rules({ showIds: ["a", "gone", "b"] }), ["a", "b", "c"])
        .showIds,
    ).toEqual(["a", "b"])
  })

  it("leaves no show picked when every picked show is gone, so saving asks for one", () => {
    expect(followedOnly(rules({ showIds: ["gone"] }), ["a"]).showIds).toEqual(
      [],
    )
  })

  it("leaves all shows alone", () => {
    const all = rules({ showIds: null })
    expect(followedOnly(all, ["a"])).toBe(all)
  })
})

describe("playlistDownloads", () => {
  const episode = (id: string) => ({
    id,
    showId: "s",
    audioUrl: `u/${id}`,
    audioType: "audio/mpeg",
  })
  const many = Array.from({ length: 8 }, (_, i) => episode(`e${i}`))

  it("takes each playlist's first episodes, only for playlists that ask", () => {
    const picked = playlistDownloads(
      [
        { id: "p1", autoDownload: true },
        { id: "p2", autoDownload: false },
      ],
      new Map([
        ["p1", many],
        ["p2", [episode("x")]],
      ]),
      new Set(),
    )
    expect(picked.map((e) => e.id)).toEqual(
      many.slice(0, AUTO_DOWNLOAD_LIMIT).map((e) => e.id),
    )
  })

  it("leaves out what is downloaded, on its way or failed, and does not count it", () => {
    const picked = playlistDownloads(
      [{ id: "p1", autoDownload: true }],
      new Map([["p1", many]]),
      new Set(["e0", "e1"]),
    )
    expect(picked.map((e) => e.id)).toEqual(["e2", "e3", "e4"])
  })

  it("takes an episode once when two playlists hold it", () => {
    const picked = playlistDownloads(
      [
        { id: "p1", autoDownload: true },
        { id: "p2", autoDownload: true },
      ],
      new Map([
        ["p1", [episode("a"), episode("b")]],
        ["p2", [episode("b"), episode("c")]],
      ]),
      new Set(),
    )
    expect(picked.map((e) => e.id)).toEqual(["a", "b", "c"])
  })

  it("does not auto-download a playlist of episodes that are not downloaded", () => {
    const picked = playlistDownloads(
      [
        {
          id: "p1",
          autoDownload: true,
          rules: { downloaded: "notDownloaded" },
        },
        { id: "p2", autoDownload: true, rules: { downloaded: "any" } },
      ],
      new Map([
        ["p1", many],
        ["p2", [episode("x")]],
      ]),
      new Set(),
    )
    expect(picked.map((e) => e.id)).toEqual(["x"])
  })

  it("leaves out played episodes when asked to", () => {
    const list = [
      { ...episode("a"), played: true },
      { ...episode("b"), played: false },
    ]
    const playlists = [{ id: "p1", autoDownload: true }]
    const matches = new Map([["p1", list]])
    expect(
      playlistDownloads(playlists, matches, new Set(), true).map((e) => e.id),
    ).toEqual(["b"])
    expect(
      playlistDownloads(playlists, matches, new Set()).map((e) => e.id),
    ).toEqual(["a", "b"])
  })
})
