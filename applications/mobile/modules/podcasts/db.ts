// LOFI-FORK: the podcasts section's library file (see FORK.md).
//
// Shows and episodes live in their own SQLite file, `podcasts.db`, next to the books'
// database. Storyteller's own database, its migrations and its store are not touched.
// Not imported by any test, because op-sqlite is native.
import {
  ANDROID_DATABASE_PATH,
  type DB,
  IOS_DOCUMENT_PATH,
  open,
} from "@op-engineering/op-sqlite"
import { Platform } from "react-native"

import { rememberUnsubscribed } from "./appleMemory"
import { notifyLibraryChanged, wordsVersion } from "./changes"
import { deleteDownloads } from "./downloadsNative"
import {
  LAST_LISTENED_SQL,
  RECORD_LISTEN_SQL,
  SHOW_ACTIVITY_SQL,
  SHOW_EPISODES_SQL,
} from "./episodeSql"
import { rankEpisodes } from "./fuzzySearch"
import {
  type Show,
  type StoredEpisode,
  episodeFromRow,
  listEpisodeFromRow,
  showFromRow,
  sortEpisodes,
  withFullText,
} from "./library"
import { type ActivityByShow } from "./libraryView"
import { relatedWordsFor } from "./relatedWordsNative"
import { migrationStatements } from "./schema"
import {
  type EpisodeHit,
  SEARCH_INDEX_SQL,
  SEARCH_LIMIT,
  hitFromRow,
  hitsByIdsQuery,
} from "./search"
import { createSearchIndex } from "./searchIndex"
import { removeManyFromUpNext } from "./upNextNative"

let opened: Promise<DB> | null = null

/** Opens the file the first time it is needed and creates or upgrades its tables. */
export function database(): Promise<DB> {
  opened ??= (async () => {
    const db = open({
      name: "podcasts.db",
      location:
        Platform.OS === "android"
          ? ANDROID_DATABASE_PATH
          : `${IOS_DOCUMENT_PATH}/SQLite`,
    })
    await db.execute("PRAGMA foreign_keys = ON")
    const result = await db.execute("PRAGMA user_version")
    const version = Number(result.rows[0]?.["user_version"] ?? 0)
    const statements = migrationStatements(version)
    if (statements.length > 0) {
      await db.transaction(async (tx) => {
        for (const statement of statements) await tx.execute(statement)
      })
    }
    return db
  })()
  // A failed open is tried again next time.
  opened.catch(() => {
    opened = null
  })
  return opened
}

export async function rows(sql: string, params: (string | number)[] = []) {
  const db = await database()
  return (await db.execute(sql, params)).rows
}

// MARK: Reading

export async function listShows(): Promise<Show[]> {
  const found = await rows("SELECT * FROM shows ORDER BY title COLLATE NOCASE")
  return found.map(showFromRow)
}

/**
 * Per show: when its newest dated episode came out, whether that episode is played or archived, and how
 * many unplayed, unarchived episodes came out at or after the show was followed. Episodes with no date
 * never count as newer. One query for the whole library, for ordering and badges.
 */
export async function listShowActivity(): Promise<ActivityByShow> {
  const found = await rows(SHOW_ACTIVITY_SQL)
  const activity: ActivityByShow = {}
  for (const row of found) {
    const newest = row["newest_at"]
    activity[String(row["show_id"])] = {
      newestAt: typeof newest === "number" ? newest : null,
      newestPlayed: row["newest_played"] !== 0,
      unplayedSince: Number(row["unplayed_since"] ?? 0),
    }
  }
  return activity
}

/** Keeps "Your order": the shows' places, 0 for the first, saved in one transaction. */
export async function saveOwnOrder(ids: string[]): Promise<void> {
  const db = await database()
  await db.transaction(async (tx) => {
    for (const [position, id] of ids.entries()) {
      await tx.execute("UPDATE shows SET own_position = ? WHERE id = ?", [
        position,
        id,
      ])
    }
  })
  notifyLibraryChanged()
}

export async function getShow(id: string): Promise<Show | null> {
  const found = await rows("SELECT * FROM shows WHERE id = ?", [id])
  return found[0] ? showFromRow(found[0]) : null
}

/** A show's episodes, newest first. */
export async function listEpisodes(showId: string): Promise<StoredEpisode[]> {
  const found = await rows("SELECT * FROM episodes WHERE show_id = ?", [showId])
  return sortEpisodes(found.map(episodeFromRow))
}

/** A show's episodes for its page: see `SHOW_EPISODES_SQL`. */
export async function listShowEpisodes(
  showId: string,
): Promise<StoredEpisode[]> {
  const found = await rows(SHOW_EPISODES_SQL, [showId])
  return found.map(listEpisodeFromRow)
}

/** The episode with its full notes and people, for a row that came from a list's read. */
export async function fullEpisode(
  episode: StoredEpisode,
): Promise<StoredEpisode> {
  if (!episode.partial) return episode
  const full = await getEpisode(episode.id)
  return full ? withFullText(episode, full) : episode
}

/** The episodes with these ids that are in the library. Ids the library lacks are left out. */
export async function listEpisodesByIds(
  ids: readonly string[],
): Promise<StoredEpisode[]> {
  if (ids.length === 0) return []
  const marks = ids.map(() => "?").join(", ")
  const found = await rows(`SELECT * FROM episodes WHERE id IN (${marks})`, [
    ...ids,
  ])
  return found.map(episodeFromRow)
}

export async function getEpisode(id: string): Promise<StoredEpisode | null> {
  const found = await rows("SELECT * FROM episodes WHERE id = ?", [id])
  return found[0] ? episodeFromRow(found[0]) : null
}

const searchIndex = createSearchIndex(
  () => rows(SEARCH_INDEX_SQL),
  wordsVersion,
)

/** Reads the words of all episodes now, for a field one is about to type into. */
export function readSearchAhead(): void {
  searchIndex.docs().catch(() => {})
}

/**
 * Calls `then` once the search has the notes of all episodes too, or never when it has them now.
 * The answer takes it back.
 */
export function onceNotesAreIn(then: () => void): () => void {
  if (searchIndex.whole()) return () => {}
  let wanted = true
  searchIndex.docs().then(
    () => {
      if (wanted) then()
    },
    () => {},
  )
  return () => {
    wanted = false
  }
}

/**
 * Episodes of followed shows that match what was typed, best first (see fuzzySearch.ts).
 * Typos, the start of a word, the show's name and nearly the same words are allowed. It does not
 * wait for the notes: until they are in, the titles and the shows answer (`onceNotesAreIn`).
 */
export async function searchEpisodes(
  input: string,
  limit = SEARCH_LIMIT,
): Promise<EpisodeHit[]> {
  const [titles, related] = await Promise.all([
    searchIndex.titles(),
    relatedWordsFor(input),
  ])
  let ids = rankEpisodes(input, titles, limit, related)
  // Without a title that fits, "nothing found" has to wait for the notes.
  if (ids.length === 0 && !searchIndex.whole()) {
    ids = rankEpisodes(input, await searchIndex.docs(), limit, related)
  }
  if (ids.length === 0) return []
  const query = hitsByIdsQuery(ids)
  const hits = new Map(
    (await rows(query.sql, query.params)).map((row) => {
      const hit = hitFromRow(row)
      return [hit.episode.id, hit] as const
    }),
  )
  return ids.flatMap((id) => hits.get(id) ?? [])
}

// MARK: Playing

/**
 * Keeps where the listener is in an episode, and whether it counts as played. `notify` is
 * false for a save that no list could show yet, so the open screens do not read again.
 */
export async function savePlayback(
  episodeId: string,
  position: number,
  played: boolean,
  notify = true,
): Promise<void> {
  const db = await database()
  const now = Date.now()
  await db.execute(RECORD_LISTEN_SQL, [
    Math.max(0, position),
    played ? 1 : 0,
    now,
    now,
    episodeId,
  ])
  if (notify) notifyLibraryChanged(false)
}

/** The episode played most recently, for the mini player after the app restarts. */
export async function lastPlayedEpisode(): Promise<StoredEpisode | null> {
  const found = await rows(LAST_LISTENED_SQL)
  return found[0] ? episodeFromRow(found[0]) : null
}

/** Keeps the main colour of a show's artwork, worked out once by the player. */
export async function saveArtworkColor(
  showId: string,
  color: string,
): Promise<void> {
  const db = await database()
  await db.execute("UPDATE shows SET artwork_color = ? WHERE id = ?", [
    color,
    showId,
  ])
  notifyLibraryChanged()
}

/**
 * Removes the show and its episodes from the library, and the episodes' downloads and
 * places in Up Next. The
 * downloads go first: if one can't be removed the show stays, so no file is left behind
 * that nothing points to.
 */
export async function unsubscribe(id: string): Promise<void> {
  const db = await database()
  const show = await getShow(id)
  const found = await rows("SELECT id FROM episodes WHERE show_id = ?", [id])
  const ids = found.map((row) => String(row["id"]))
  await deleteDownloads(ids)
  await removeManyFromUpNext(ids)
  await db.transaction(async (tx) => {
    await tx.execute("DELETE FROM episodes WHERE show_id = ?", [id])
    await tx.execute("DELETE FROM shows WHERE id = ?", [id])
  })
  // The Apple Podcasts list never adds a show the listener dropped.
  if (show) await rememberUnsubscribed(show.feedUrl, show.title)
  notifyLibraryChanged()
}
