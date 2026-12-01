// LOFI-FORK: the podcasts section's episode actions (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  CLEAR_HISTORY_SQL,
  HISTORY_SQL,
  LAST_LISTENED_SQL,
  MARK_PLAYED_FROM_APPLE_SQL,
  markPlayedFromAppleStatements,
  SET_PLAYED_SQL,
  SET_STARRED_SQL,
  STAR_ORDER_SQL,
  RECORD_LISTEN_SQL,
  SHOW_ACTIVITY_SQL,
} from "./episodeSql"
import { migrationStatements } from "./schema"
import {
  addEpisode,
  addShow,
  openTestDatabase,
  queryPlan,
} from "./testDatabase"

function setup() {
  const db = openTestDatabase()
  addShow(db)
  addEpisode(db, { id: "a", published_at: 1000 })
  addEpisode(db, { id: "b", published_at: 2000 })
  addEpisode(db, { id: "c", published_at: 3000 })
  return db
}

function ids(rows: unknown[]): string[] {
  return rows.map((row) => String((row as { id: string }).id))
}

describe("starring", () => {
  it("stamps the time when starring and clears it when unstarring", () => {
    const db = setup()
    db.prepare(SET_STARRED_SQL).run(500, "a")
    expect(
      db.prepare("SELECT starred_at FROM episodes WHERE id = 'a'").get(),
    ).toEqual({
      starred_at: 500,
    })
    db.prepare(SET_STARRED_SQL).run(null, "a")
    expect(
      db.prepare("SELECT starred_at FROM episodes WHERE id = 'a'").get(),
    ).toEqual({
      starred_at: null,
    })
  })

  it("lists starred episodes newest star first", () => {
    const db = setup()
    db.prepare(SET_STARRED_SQL).run(100, "a")
    db.prepare(SET_STARRED_SQL).run(300, "c")
    db.prepare(SET_STARRED_SQL).run(200, "b")
    expect(ids(db.prepare(STAR_ORDER_SQL).all())).toEqual(["c", "b", "a"])
  })
})

describe("marking played", () => {
  it("marks played, keeping the place", () => {
    const db = setup()
    db.prepare("UPDATE episodes SET position_seconds = 30 WHERE id = 'a'").run()
    db.prepare(SET_PLAYED_SQL).run(1, 1, 1, 800, "a")
    expect(
      db
        .prepare("SELECT played, position_seconds FROM episodes WHERE id = 'a'")
        .get(),
    ).toEqual({ played: 1, position_seconds: 30 })
  })

  it("starts the clean-up clock once, and not for unplayed", () => {
    const db = setup()
    db.prepare("UPDATE episodes SET last_played_at = 50 WHERE id = 'b'").run()
    for (const id of ["a", "b"])
      db.prepare(SET_PLAYED_SQL).run(1, 1, 1, 800, id)
    db.prepare(SET_PLAYED_SQL).run(0, 0, 0, 900, "c")
    expect(
      db
        .prepare(
          "SELECT id, last_played_at, history_at FROM episodes ORDER BY id",
        )
        .all(),
    ).toEqual([
      { id: "a", last_played_at: 800, history_at: null },
      { id: "b", last_played_at: 50, history_at: null },
      { id: "c", last_played_at: null, history_at: null },
    ])
  })

  it("marks unplayed and forgets the place", () => {
    const db = setup()
    db.prepare(
      "UPDATE episodes SET position_seconds = 30, played = 1 WHERE id = 'a'",
    ).run()
    db.prepare(SET_PLAYED_SQL).run(0, 0, 0, 800, "a")
    expect(
      db
        .prepare("SELECT played, position_seconds FROM episodes WHERE id = 'a'")
        .get(),
    ).toEqual({ played: 0, position_seconds: 0 })
  })
})

describe("the listening history", () => {
  it("lists episodes by when they were last listened to, newest first", () => {
    const db = setup()
    const first = RECORD_LISTEN_SQL
    db.prepare(first).run(5, 0, 1000, 1000, "b")
    db.prepare(first).run(5, 0, 3000, 3000, "a")
    db.prepare(first).run(5, 0, 2000, 2000, "c")
    expect(ids(db.prepare(HISTORY_SQL).all())).toEqual(["a", "c", "b"])
  })

  it("leaves out episodes never listened to", () => {
    const db = setup()
    expect(db.prepare(HISTORY_SQL).all()).toEqual([])
  })

  it("is emptied by clearing, which keeps the last-played times", () => {
    const db = setup()
    db.prepare(RECORD_LISTEN_SQL).run(5, 1, 1000, 1000, "a")
    db.prepare(CLEAR_HISTORY_SQL).run()
    expect(db.prepare(HISTORY_SQL).all()).toEqual([])
    expect(
      db
        .prepare("SELECT last_played_at, played FROM episodes WHERE id = 'a'")
        .get(),
    ).toEqual({ last_played_at: 1000, played: 1 })
  })

  it("fills the history from the last-played times of an older file", () => {
    const all = migrationStatements(0).slice(0, -1)
    const step = migrationStatements(7).slice(0, -1)
    const db = openTestDatabase(all.slice(0, all.length - step.length))
    addShow(db)
    addEpisode(db, { id: "a", last_played_at: 700 })
    addEpisode(db, { id: "b" })
    for (const statement of step) db.exec(statement)
    expect(
      db.prepare("SELECT id, history_at FROM episodes ORDER BY id").all(),
    ).toEqual([
      { id: "a", history_at: 700 },
      { id: "b", history_at: null },
    ])
  })
})

describe("marking played from Apple Podcasts", () => {
  it("stamps the clean-up time once and leaves the history alone", () => {
    const db = setup()
    db.prepare("UPDATE episodes SET last_played_at = 50 WHERE id = 'b'").run()
    for (const id of ["a", "b"]) {
      db.prepare(MARK_PLAYED_FROM_APPLE_SQL).run(900, "show-1", id)
    }
    expect(
      db
        .prepare(
          "SELECT id, played, last_played_at, history_at FROM episodes WHERE id IN ('a', 'b', 'c') ORDER BY id",
        )
        .all(),
    ).toEqual([
      { id: "a", played: 1, last_played_at: 900, history_at: null },
      { id: "b", played: 1, last_played_at: 50, history_at: null },
      { id: "c", played: 0, last_played_at: null, history_at: null },
    ])
  })

  it("matches by the show and the feed's guid, and only an unplayed episode", () => {
    const db = openTestDatabase()
    addShow(db)
    addEpisode(db, { id: "a", guid: "g1", played: 1 })
    expect(
      db.prepare(MARK_PLAYED_FROM_APPLE_SQL).run(900, "show-1", "g1").changes,
    ).toBe(0)
  })
})

describe("marking many episodes played from Apple Podcasts", () => {
  it("makes a statement per 200 guids and marks only the unplayed ones", () => {
    const db = openTestDatabase()
    addShow(db)
    const guids = Array.from({ length: 450 }, (_, i) => `g${i}`)
    for (const guid of guids) addEpisode(db, { id: guid })
    db.prepare(
      "UPDATE episodes SET played = 1, last_played_at = 50 WHERE id = 'g7'",
    ).run()
    const statements = markPlayedFromAppleStatements(900, "show-1", guids)
    expect(statements).toHaveLength(3)
    let changed = 0
    for (const [sql, params] of statements) {
      changed += Number(db.prepare(sql).run(...params).changes)
    }
    expect(changed).toBe(449)
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM episodes WHERE played = 1").get(),
    ).toEqual({ n: 450 })
    expect(
      db.prepare("SELECT last_played_at FROM episodes WHERE id = 'g7'").get(),
    ).toEqual({ last_played_at: 50 })
  })

  it("makes no statement for no guids", () => {
    expect(markPlayedFromAppleStatements(900, "show-1", [])).toEqual([])
  })
})

describe("the episode to restore in the mini player", () => {
  it("is the one listened to last, not one marked played in Apple Podcasts", () => {
    const db = setup()
    db.prepare(RECORD_LISTEN_SQL).run(5, 0, 1000, 1000, "a")
    db.prepare(MARK_PLAYED_FROM_APPLE_SQL).run(5000, "show-1", "b")
    db.prepare(SET_PLAYED_SQL).run(1, 1, 1, 6000, "c")
    expect(ids(db.prepare(LAST_LISTENED_SQL).all())).toEqual(["a"])
  })

  it("is empty when nothing was listened to or the history was cleared", () => {
    const db = setup()
    expect(db.prepare(LAST_LISTENED_SQL).all()).toEqual([])
    db.prepare(RECORD_LISTEN_SQL).run(5, 0, 1000, 1000, "a")
    db.prepare(CLEAR_HISTORY_SQL).run()
    expect(db.prepare(LAST_LISTENED_SQL).all()).toEqual([])
  })
})

describe("the Library activity", () => {
  it("reads the played state from an index, not from the wide episode rows", () => {
    const plan = queryPlan(openTestDatabase(), SHOW_ACTIVITY_SQL)
    expect(plan).toContain("COVERING INDEX episodes_show_state")
    expect(plan).not.toMatch(/SEARCH [mnu] USING INDEX/)
  })

  it("counts an archived newest episode as done, like a played one", () => {
    const db = setup()
    const newest = () =>
      (db.prepare(SHOW_ACTIVITY_SQL).get() as { newest_played: number })
        .newest_played
    expect(newest()).toBe(0)
    db.prepare("UPDATE episodes SET archived = 1 WHERE id = 'c'").run()
    expect(newest()).toBe(1)
    db.prepare(
      "UPDATE episodes SET archived = 0, played = 1 WHERE id = 'c'",
    ).run()
    expect(newest()).toBe(1)
  })
})
