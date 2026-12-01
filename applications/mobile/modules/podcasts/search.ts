// LOFI-FORK: the podcasts section's episode search in your shows (see FORK.md).
//
// The SQL around the search. One query reads the words of every episode for the in-memory
// index (searchIndex.ts, ranked by fuzzySearch.ts); another reads the full rows of the ranked
// episodes to show. db.ts runs them.
import { type StoredEpisode, episodeFromRow } from "./library"

/** How many results one search gives. */
export const SEARCH_LIMIT = 100

/** What the index needs of every episode that is not archived. Notes are cut to 2000 characters. */
export const SEARCH_INDEX_SQL = `SELECT e.id, e.title, substr(e.notes, 1, 2000) AS notes,
    e.published_at, s.title AS show_title
  FROM episodes e JOIN shows s ON s.id = e.show_id
  WHERE e.archived = 0`

/** The query and its values for the full rows of these episodes (in no set order). */
export function hitsByIdsQuery(ids: string[]): {
  sql: string
  params: string[]
} {
  const marks = ids.map(() => "?").join(", ")
  return {
    sql: `SELECT e.*, s.title AS show_title, s.image_url AS show_image_url
    FROM episodes e JOIN shows s ON s.id = e.show_id
    WHERE e.archived = 0 AND e.id IN (${marks})`,
    params: ids,
  }
}

/** One episode found in the library, with the show it belongs to. */
export type EpisodeHit = {
  episode: StoredEpisode
  showTitle: string
  showImageUrl: string | null
}

export function hitFromRow(row: Record<string, unknown>): EpisodeHit {
  const image = row["show_image_url"]
  return {
    episode: episodeFromRow(row),
    showTitle: typeof row["show_title"] === "string" ? row["show_title"] : "",
    showImageUrl: typeof image === "string" ? image : null,
  }
}
