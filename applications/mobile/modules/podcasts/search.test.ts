// LOFI-FORK: the podcasts section's episode search in your shows (see FORK.md).
//
// The queries are run against a real SQLite (Node's own, in memory) with the library's real tables,
// so the columns and the join are tested, not just the text of the queries.
import { describe, expect, it } from "vitest"

import { migrationStatements } from "./schema"
import {
  SEARCH_NOTES_SQL,
  SEARCH_TITLES_SQL,
  hitFromRow,
  hitsByIdsQuery,
} from "./search"
import { createSearchIndex } from "./searchIndex"
import { rankEpisodes } from "./wordIndex"

describe("hitsByIdsQuery", () => {
  it("has one mark for each id", () => {
    const query = hitsByIdsQuery(["a", "b", "c"])
    expect(query.params).toEqual(["a", "b", "c"])
    expect(query.sql.match(/\?/g)).toHaveLength(3)
  })
})

// Node's built-in SQLite is there from Node 22.13; older versions skip the rest.
let Database:
  | (new (path: string) => {
      exec(sql: string): void
      prepare(sql: string): {
        run(...values: unknown[]): unknown
        all(...values: unknown[]): Record<string, unknown>[]
      }
    })
  | null = null
try {
  Database = (await import("node:sqlite")).DatabaseSync as never
} catch {
  Database = null
}

describe.skipIf(!Database)("running the queries", () => {
  function library() {
    const db = new Database!(":memory:")
    for (const statement of migrationStatements(0)) db.exec(statement)
    db.exec(
      `INSERT INTO shows (id, feed_url, title, image_url, added_at, refreshed_at)
       VALUES ('s1', 'https://a.test/rss', 'Space Show', 'https://img/s1.jpg', 0, 0),
              ('s2', 'https://b.test/rss', 'Other Show', NULL, 0, 0)`,
    )
    const add = db.prepare(
      `INSERT INTO episodes (id, show_id, guid, title, published_at, notes, audio_url, audio_type, archived)
       VALUES (?, ?, ?, ?, ?, ?, 'https://cdn.test/a.mp3', 'audio/mpeg', ?)`,
    )
    const episodes: [string, string, string, number | null, string, number][] =
      [
        ["e1", "s1", "Moon base", 1000, "About the lunar camp.", 0],
        [
          "e2",
          "s1",
          "Rockets",
          3000,
          "<p>A moon base is not a base on Mars.</p>",
          0,
        ],
        ["e3", "s2", "Base of the moon", 2000, "", 0],
        ["e4", "s2", "Undated moon base", null, "", 0],
        ["e5", "s2", "Hidden moon base", 5000, "", 1],
      ]
    for (const [id, show, title, date, notes, archived] of episodes) {
      add.run(id, show, id, title, date, notes, archived)
    }
    return db
  }

  function indexOf(db: ReturnType<typeof library>) {
    const read = {
      titles: async () => db.prepare(SEARCH_TITLES_SQL).all(),
      notes: async (after: number) => db.prepare(SEARCH_NOTES_SQL).all(after),
    }
    return createSearchIndex(read, () => 0).all()
  }

  it("reads every episode that is not archived, the newest first and undated last", async () => {
    const { ids } = await indexOf(library())
    expect(ids).toEqual(["e2", "e3", "e1", "e4"])
  })

  it("ranks them, with a typo, by the show's name and by the notes", async () => {
    const index = await indexOf(library())
    expect(rankEpisodes("moon mars", index)).toEqual(["e2"])
    expect(rankEpisodes("lunr camp", index)).toEqual(["e1"])
    expect(rankEpisodes("other show", index)).toEqual(["e3", "e4"])
  })

  it("breaks ties with the newest first and undated last, then by id", async () => {
    const db = library()
    db.exec("UPDATE episodes SET title = 'Moon', notes = ''")
    db.exec("UPDATE episodes SET published_at = 2000 WHERE id = 'e1'")
    expect(rankEpisodes("moon", await indexOf(db))).toEqual([
      "e2",
      "e1",
      "e3",
      "e4",
    ])
  })

  it("reads the notes from place to place, not the whole file each time", () => {
    const db = library()
    const page = db.prepare(SEARCH_NOTES_SQL)
    expect(page.all(0).map(({ place }) => place)).toEqual([1, 2, 3, 4])
    expect(page.all(2)).toEqual([
      { place: 3, notes: "" },
      { place: 4, notes: "" },
    ])
    expect(page.all(4)).toEqual([])
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${SEARCH_NOTES_SQL}`).all(0)
    expect(plan).toMatchObject([
      { detail: "SEARCH episodes USING INTEGER PRIMARY KEY (rowid>?)" },
    ])
  })

  it("brings the full rows of the ranked episodes, with the show's name and picture", () => {
    const query = hitsByIdsQuery(["e1", "e5"])
    const hits = library()
      .prepare(query.sql)
      .all(...query.params)
      .map(hitFromRow)
    // The archived episode is left out even when asked for.
    expect(hits).toHaveLength(1)
    expect(hits[0]?.episode.title).toBe("Moon base")
    expect(hits[0]?.showTitle).toBe("Space Show")
    expect(hits[0]?.showImageUrl).toBe("https://img/s1.jpg")
  })
})
