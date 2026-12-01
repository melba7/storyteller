// LOFI-FORK: the podcasts section's episode search in your shows (see FORK.md).
//
// The two queries are run against a real SQLite (Node's own, in memory) with the library's
// real tables, so the columns and the join are tested, not just the text of the queries.
import { describe, expect, it } from "vitest"

import { rankEpisodes } from "./fuzzySearch"
import { migrationStatements } from "./schema"
import { SEARCH_INDEX_SQL, hitFromRow, hitsByIdsQuery } from "./search"
import { docFromRow } from "./searchIndex"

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

  it("reads the words of every episode that is not archived, with its show", () => {
    const docs = library().prepare(SEARCH_INDEX_SQL).all().map(docFromRow)
    expect(docs.map((doc) => doc.id).sort()).toEqual(["e1", "e2", "e3", "e4"])
    expect(docs.find((doc) => doc.id === "e1")?.show).toEqual(["space", "show"])
  })

  it("ranks them, with a typo, by the show's name and by the notes", () => {
    const docs = library().prepare(SEARCH_INDEX_SQL).all().map(docFromRow)
    expect(rankEpisodes("moon mars", docs)).toEqual(["e2"])
    expect(rankEpisodes("lunr camp", docs)).toEqual(["e1"])
    expect(rankEpisodes("other show", docs)).toEqual(["e3", "e4"])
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
