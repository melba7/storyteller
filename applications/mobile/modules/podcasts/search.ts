// LOFI-FORK: the podcasts section's episode search in your shows (see FORK.md).
//
// The SQL around the search. Two queries read the words of every episode for the index in memory
// (searchIndex.ts, ranked by wordIndex.ts); another reads the full rows of the ranked episodes to
// show. db.ts runs them.
import { type StoredEpisode, episodeFromRow } from "./library"

/** How many results one search gives. */
export const SEARCH_LIMIT = 100

/**
 * The titles of all episodes that are not archived, and where each stands in the file. The newest come
 * first and those without a date last: of episodes that match equally well the first one wins.
 */
export const SEARCH_TITLES_SQL = `SELECT e.rowid AS place, e.id, e.title, s.title AS show_title
  FROM episodes e JOIN shows s ON s.id = e.show_id
  WHERE e.archived = 0 ORDER BY e.published_at DESC, e.id`

/**
 * The notes of the next episodes of the file, cut to 2000 characters. All at once they are tens of
 * megabytes, which came just as the keyboard was on its way up. Params: the place of the last one.
 */
export const SEARCH_NOTES_SQL = `SELECT rowid AS place, substr(notes, 1, 2000) AS notes
  FROM episodes WHERE rowid > ? AND archived = 0 ORDER BY rowid LIMIT 500`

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
