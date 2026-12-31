// LOFI-FORK: the podcasts section's episode actions (see FORK.md).
//
// The SQL behind starring, marking played and the listening history, kept apart from db.ts
// (which needs the native SQLite module) so tests can run it against a real database.

/** How much of an episode's notes a list's row reads: it shows two lines of them. */
export const LIST_NOTES_LIMIT = 1000

/**
 * The columns of a list's read, with only the start of the notes and no people. `from` is the
 * table's name in the query, with its dot ("e."), where a join needs it. Read the rows with
 * `listEpisodeFromRow`.
 */
export function listColumns(from = ""): string {
  const columns = (names: string[]) =>
    names.map((name) => `${from}${name}`).join(", ")
  return `${columns(["id", "show_id", "guid", "title", "published_at", "duration_seconds"])},
  substr(${from}notes, 1, ${LIST_NOTES_LIMIT}) AS notes, length(${from}notes) > ${LIST_NOTES_LIMIT} AS notes_cut,
  ${columns(["audio_url", "audio_type", "audio_bytes", "image_url", "season", "number", "transcript_url"])},
  ${columns(["transcript_type", "chapters_url", "position_seconds", "played", "last_played_at", "archived", "starred_at"])}`
}

/** Params: when it was starred (null to unstar), episode id. */
export const SET_STARRED_SQL = "UPDATE episodes SET starred_at = ? WHERE id = ?"

/** The starred episodes, the one starred last first. Read the rows with `listEpisodeFromRow`. */
export const STAR_ORDER_SQL = `SELECT ${listColumns()}
  FROM episodes WHERE starred_at IS NOT NULL ORDER BY starred_at DESC`

/**
 * Params: played (1 or 0), the same again, the same again, the time now, episode id. Marking
 * played keeps the place and starts the clean-up clock (`last_played_at`) if none is running,
 * so "delete played" and "archive after played" apply; it leaves the history alone. Marking
 * unplayed forgets the place.
 */
export const SET_PLAYED_SQL =
  "UPDATE episodes SET played = ?, position_seconds = CASE WHEN ? = 1 THEN position_seconds ELSE 0 END, last_played_at = CASE WHEN ? = 1 THEN COALESCE(last_played_at, ?) ELSE last_played_at END WHERE id = ?"

/**
 * Saves where the listener is and when they listened. Params: place, played (1 or 0),
 * last played time, history time, episode id.
 */
export const RECORD_LISTEN_SQL =
  "UPDATE episodes SET position_seconds = ?, played = ?, last_played_at = ?, history_at = ? WHERE id = ?"

/**
 * An episode finished in Apple Podcasts. Params: the time of the sync, show id, the feed's
 * guid. It starts the clean-up clock (`last_played_at`) if none is running, so "delete
 * played" and "archive after a day or week" apply, and leaves the history alone.
 */
export const MARK_PLAYED_FROM_APPLE_SQL =
  "UPDATE episodes SET played = 1, last_played_at = COALESCE(last_played_at, ?) WHERE show_id = ? AND guid = ? AND played = 0"

/** The guids go to the database a few at a time, well under SQLite's limit on placeholders. */
const MARK_CHUNK = 200

/**
 * The statements that mark many episodes finished in Apple Podcasts, as MARK_PLAYED_FROM_APPLE_SQL
 * does for one: a statement per 200 guids, each as [sql, params]. Episodes already played are
 * left alone, so their clean-up clock does not move.
 */
export function markPlayedFromAppleStatements(
  now: number,
  showId: string,
  guids: readonly string[],
): [string, (string | number)[]][] {
  const statements: [string, (string | number)[]][] = []
  for (let start = 0; start < guids.length; start += MARK_CHUNK) {
    const chunk = guids.slice(start, start + MARK_CHUNK)
    statements.push([
      `UPDATE episodes SET played = 1, last_played_at = COALESCE(last_played_at, ?) WHERE show_id = ? AND played = 0 AND guid IN (${chunk.map(() => "?").join(", ")})`,
      [now, showId, ...chunk],
    ])
  }
  return statements
}

/** How many episodes the history shows. It only grows, and is read again while one plays. */
export const HISTORY_LIMIT = 1000

/** Episodes listened to, the most recent first. Read the rows with `listEpisodeFromRow`. */
export const HISTORY_SQL = `SELECT ${listColumns()}
  FROM episodes WHERE history_at IS NOT NULL ORDER BY history_at DESC LIMIT ${HISTORY_LIMIT}`

/** Empties the history. Where each episode was left, and whether it was played, stay. */
export const CLEAR_HISTORY_SQL = "UPDATE episodes SET history_at = NULL"

/**
 * The episode listened to last, for the mini player after a restart. It reads `history_at`,
 * which only real listening writes, so an episode marked played in Apple Podcasts or by hand
 * never takes its place. Clearing the history leaves the mini player empty.
 */
export const LAST_LISTENED_SQL =
  "SELECT * FROM episodes WHERE history_at IS NOT NULL ORDER BY history_at DESC LIMIT 1"

/** The show of that episode. */
export const LAST_LISTENED_SHOW_SQL = `SELECT * FROM shows WHERE id =
  (SELECT show_id FROM episodes WHERE history_at IS NOT NULL ORDER BY history_at DESC LIMIT 1)`

/**
 * Per show: its newest dated episode's date, whether that episode is done with (played or
 * archived, so the Library badge does not count it), and how many unplayed, unarchived
 * episodes came out at or after the show was followed.
 */
export const SHOW_ACTIVITY_SQL = `SELECT s.id AS show_id,
       (SELECT MAX(m.published_at) FROM episodes m WHERE m.show_id = s.id) AS newest_at,
       (SELECT CASE WHEN n.played = 1 OR n.archived = 1 THEN 1 ELSE 0 END FROM episodes n
         WHERE n.show_id = s.id AND n.published_at IS NOT NULL
         ORDER BY n.published_at DESC LIMIT 1) AS newest_played,
       (SELECT COUNT(*) FROM episodes u
         WHERE u.show_id = s.id AND u.published_at >= s.added_at
           AND u.played = 0 AND u.archived = 0) AS unplayed_since
     FROM shows s`

/**
 * A show's episodes for its page, newest first: a big show has thousands. Ties keep the order
 * `listEpisodes` gives them. Params: the show id. Read the rows with `listEpisodeFromRow`.
 */
export const SHOW_EPISODES_SQL = `SELECT ${listColumns()}
  FROM episodes WHERE show_id = ? ORDER BY published_at DESC, played, archived, rowid`
