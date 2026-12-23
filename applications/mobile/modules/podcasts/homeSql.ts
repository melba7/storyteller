// LOFI-FORK: the podcasts section's Home (see FORK.md).
//
// The SQL behind Home's "Up Next" shelf and "Your Top Shows", kept apart from the database
// file (which needs the native SQLite module) so tests can run it against a real database.
// "Your files" (the show of added audio files) is not a followed show: its episodes can be in
// progress, but are never "new".

import { listColumns } from "./episodeSql"

/** How many episodes the Up Next shelf holds. */
export const UP_NEXT_LIMIT = 20

/**
 * The shelf's candidates: every episode in progress (a place saved, not played, not
 * archived), and the newest unplayed, unarchived, dated episode of each followed show. The
 * order and the cap are `orderUpNextShelf`'s. The second half starts from the shows, so each
 * show's newest episode is found through its index instead of by reading every episode.
 * Only the start of the notes is read (read the rows with `listEpisodeFromRow`): playing and
 * queueing read the whole episode again.
 */
export const UP_NEXT_CANDIDATES_SQL = `SELECT ${listColumns()} FROM episodes
  WHERE position_seconds > 0 AND played = 0 AND archived = 0
UNION
SELECT ${listColumns("e.")} FROM shows s JOIN episodes e
  ON e.id = (SELECT n.id FROM episodes n
      WHERE n.show_id = s.id AND n.played = 0 AND n.archived = 0
        AND n.published_at IS NOT NULL
      ORDER BY n.published_at DESC, n.id LIMIT 1)
  WHERE s.id != 'local-files'`

/** Per show, when it was last listened to, from the listening history (through its index). */
export const SHOW_PLAYS_SQL = `SELECT show_id, MAX(history_at) AS last_at
  FROM episodes INDEXED BY episodes_history
  WHERE history_at IS NOT NULL AND show_id != 'local-files'
  GROUP BY show_id`

/** The dates of each followed show's six newest episodes, for how often it updates. */
export const SHOW_DATES_SQL = `SELECT show_id, published_at FROM (
    SELECT show_id, published_at,
      ROW_NUMBER() OVER (PARTITION BY show_id ORDER BY published_at DESC) AS n
    FROM episodes WHERE published_at IS NOT NULL AND show_id != 'local-files')
  WHERE n <= 6
  ORDER BY show_id, published_at DESC`
