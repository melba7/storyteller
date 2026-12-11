// LOFI-FORK: the podcasts section's feed reading and writing (see FORK.md).
//
// Reading a feed, following and refreshing a show, and the one-day cache for Apple's
// charts. These use db.ts's open file. Not imported by any test, because op-sqlite is native.
import { randomUUID } from "expo-crypto"

import { settleArrived, loadList, PENDING_KEY } from "./appleMemory"
import { feedKey, findShowByFeed, pendingGuids } from "./applePodcasts"
import { type NewEpisode, newEpisodes } from "./automatic"
import { CACHE_KEEP_MS, PRUNE_CACHE_SQL } from "./cacheSql"
import { notifyLibraryChanged, notifyLibraryChangedSoon } from "./changes"
import { connectionAfterRefresh } from "./connection"
import { reportConnection } from "./connectionStore"
import { connectionWatch } from "./connectionWatch"
import { database, getShow, listEpisodes, listShows, rows } from "./db"
import { MARK_PLAYED_FROM_APPLE_SQL } from "./episodeSql"
import { feedChanged } from "./feedChanges"
import { isUnchanged, markKey, markValue, storedMark } from "./feedMarks"
import { acceptsMove, movedFeedUrl, sameShowFollowed } from "./feedMove"
import { normalizeFeedUrl } from "./feedUrl"
import { inParallel } from "./inParallel"
import { Podcasts, type PodcastFeedData } from "./index"
import {
  type FetchedEpisode,
  type Show,
  fetchedEpisode,
  mergeEpisodes,
} from "./library"
import { feedShows, isLocalFeedUrl } from "./localFiles"
import { readableError } from "./nativeError"
import { fundingFromJson, peopleFromJson, toJson } from "./people"
import { serialByKey } from "./serialByKey"

// MARK: Reading a feed

function orNull<T>(value: T | null | undefined): T | null {
  return value ?? null
}

/**
 * Downloads and reads a feed without saving it. Throws a message to show the listener. With a
 * `known` mark, a feed that has not changed since answers `{ unchanged: true }`.
 */
async function readFeed(
  feedUrl: string,
  known: string | null,
): Promise<PodcastFeedData | { unchanged: true }> {
  if (!Podcasts) throw new Error("Podcasts need the iOS app.")
  try {
    return await Podcasts.fetchFeed(feedUrl, known)
  } catch (cause) {
    throw new Error(readableError(cause))
  }
}

/** The feed at the address another feed says it moved to, or null when it can't be read. */
async function readMovedFeed(feedUrl: string): Promise<PodcastFeedData | null> {
  try {
    const feed = await readFeed(feedUrl, null)
    return isUnchanged(feed) ? null : feed
  } catch {
    return null
  }
}

/** A full read of a feed, never "unchanged". Throws a message to show the listener. */
export async function fetchFeed(feedUrl: string): Promise<PodcastFeedData> {
  const feed = await readFeed(feedUrl, null)
  // Nothing was sent to compare with, so the phone cannot say "unchanged".
  if (isUnchanged(feed)) throw new Error("The feed couldn't be read.")
  return feed
}

// MARK: Writing

/** A pull-to-refresh and the automatic run never read one show at the same time. */
const oneRefreshAtATime = serialByKey()

/**
 * Two follows of one feed (the Apple Podcasts list, an OPML import, a pasted link) never run
 * at the same time, whatever the spelling of the address: the second finds the show.
 */
const oneFollowAtATime = serialByKey()

function insertEpisode(id: string, showId: string, episode: FetchedEpisode) {
  return [
    `INSERT INTO episodes (id, show_id, guid, title, published_at, duration_seconds, notes,
       audio_url, audio_type, audio_bytes, image_url, season, number, transcript_url,
       transcript_type, chapters_url, people)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      showId,
      episode.guid,
      episode.title,
      episode.publishedAt,
      episode.durationSeconds,
      episode.notes,
      episode.audioUrl,
      episode.audioType,
      episode.audioBytes,
      episode.imageUrl,
      episode.season,
      episode.number,
      episode.transcriptUrl,
      episode.transcriptType,
      episode.chaptersUrl,
      toJson(episode.people),
    ],
  ] as const
}

function updateEpisode(id: string, episode: FetchedEpisode) {
  return [
    `UPDATE episodes SET guid = ?, title = ?, published_at = ?, duration_seconds = ?, notes = ?,
       audio_url = ?, audio_type = ?, audio_bytes = ?, image_url = ?, season = ?, number = ?,
       transcript_url = ?, transcript_type = ?, chapters_url = ?, people = ?
     WHERE id = ?`,
    [
      episode.guid,
      episode.title,
      episode.publishedAt,
      episode.durationSeconds,
      episode.notes,
      episode.audioUrl,
      episode.audioType,
      episode.audioBytes,
      episode.imageUrl,
      episode.season,
      episode.number,
      episode.transcriptUrl,
      episode.transcriptType,
      episode.chaptersUrl,
      toJson(episode.people),
      id,
    ],
  ] as const
}

/** Subscribes to the feed at this link (a pasted one or one from the directory). */
export function subscribe(link: string): Promise<Show> {
  const feedUrl = normalizeFeedUrl(link)
  return oneFollowAtATime(feedKey(feedUrl), () => follow(feedUrl))
}

async function follow(feedUrl: string): Promise<Show> {
  // The same feed under another spelling (http, www, a closing slash) is the same show.
  const existing = findShowByFeed(await listShows(), feedUrl)
  if (existing) return existing

  const feed = await fetchFeed(feedUrl)
  // Looked at again: another follow of a feed that moved may have saved it meanwhile.
  const savedMeanwhile = findShowByFeed(await listShows(), feedUrl)
  if (savedMeanwhile) return savedMeanwhile
  // The same show followed under an address that has since moved is not followed twice.
  const followed = await listShows()
  const title = feed.title.trim().toLowerCase()
  const guidsByShow = new Map<string, Set<string>>()
  for (const show of followed) {
    if (show.title.trim().toLowerCase() !== title) continue
    const stored = await rows("SELECT guid FROM episodes WHERE show_id = ?", [
      show.id,
    ])
    guidsByShow.set(show.id, new Set(stored.map((row) => String(row["guid"]))))
  }
  const same = sameShowFollowed(feed, followed, guidsByShow)
  if (same) return same
  const now = Date.now()
  const id = randomUUID()
  const { insert } = mergeEpisodes([], feed.episodes.map(fetchedEpisode))
  const db = await database()
  await db.transaction(async (tx) => {
    await tx.execute(
      `INSERT INTO shows (id, feed_url, title, author, description, image_url, link, language,
         added_at, refreshed_at, categories, funding, people)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        feedUrl,
        feed.title,
        orNull(feed.author),
        feed.description,
        orNull(feed.imageUrl),
        orNull(feed.link),
        orNull(feed.language),
        now,
        now,
        JSON.stringify(feed.categories ?? []),
        toJson(fundingFromJson(toJson(feed.funding))),
        toJson(peopleFromJson(toJson(feed.people))),
      ],
    )
    for (const episode of insert) {
      const [sql, params] = insertEpisode(randomUUID(), id, episode)
      await tx.execute(sql, [...params])
    }
  })
  notifyLibraryChanged()
  const show = await getShow(id)
  if (!show) throw new Error("The show couldn't be saved.")
  return show
}

/**
 * Reads the show's feed again: adds new episodes, updates changed ones, deletes none. Returns
 * the episodes it added, for downloading the newest one by itself. A feed that has not changed
 * since the last read is skipped, unless `force` reads it in full anyway.
 */
export function refreshShow(
  id: string,
  options: { force?: boolean; soon?: boolean } = {},
): Promise<NewEpisode[]> {
  return oneRefreshAtATime(id, () =>
    readFeedAgain(id, options.force === true, options.soon === true),
  )
}

/** `soon` lets the screens hear of the change within a second, with the other shows' changes. */
async function readFeedAgain(
  id: string,
  force: boolean,
  soon: boolean,
): Promise<NewEpisode[]> {
  const show = await getShow(id)
  // "Your files" has no feed to read.
  if (!show || isLocalFeedUrl(show.feedUrl)) return []
  const known = force
    ? null
    : storedMark((await cacheGet(markKey(id)))?.value ?? null, show.feedUrl)
  const feed = await readFeed(show.feedUrl, known)
  // Nothing new: no database write and no screen reads the library again.
  if (isUnchanged(feed)) return []
  const stored = await listEpisodes(id)
  // A feed that announced a new address is followed there, so the show keeps matching the
  // Mac's teaching table and Apple Podcasts. The new address is read first, and the show moves
  // only if it answers as this show: a stale address would break the show for good.
  const named = movedFeedUrl(show, feed.newFeedUrl, await listShows())
  const movedTo =
    named !== null && acceptsMove(feed, await readMovedFeed(named))
      ? named
      : null
  const { insert, update } = mergeEpisodes(
    stored,
    feed.episodes.map(fetchedEpisode),
  )
  const ids = insert.map(() => randomUUID())
  // Episodes Apple Podcasts says were finished before they reached this phone arrive played,
  // so they do not count as new.
  const finished = pendingGuids(
    await loadList(PENDING_KEY).catch(() => []),
    show.feedUrl,
  )
  const arrived = insert.map((episode) => finished.has(episode.guid))
  const db = await database()
  let gone = false
  await db.transaction(async (tx) => {
    // The show may have been unfollowed since the feed was read: its episodes could not be
    // saved (the foreign key), and a failing transaction would undo the other writes too.
    const present = await tx.execute("SELECT 1 FROM shows WHERE id = ?", [id])
    if (present.rows.length === 0) {
      gone = true
      return
    }
    // feedChanged (feedChanges.ts) compares these same values: a new column needs a line there.
    await tx.execute(
      `UPDATE shows SET title = ?, author = ?, description = ?, image_url = ?, link = ?,
         language = ?, refreshed_at = ?, categories = ?, funding = ?, people = ?,
         feed_url = ?
       WHERE id = ?`,
      [
        feed.title,
        orNull(feed.author),
        feed.description,
        orNull(feed.imageUrl),
        orNull(feed.link),
        orNull(feed.language),
        Date.now(),
        JSON.stringify(feed.categories ?? []),
        toJson(fundingFromJson(toJson(feed.funding))),
        toJson(peopleFromJson(toJson(feed.people))),
        movedTo ?? show.feedUrl,
        id,
      ],
    )
    for (const [at, episode] of insert.entries()) {
      const [sql, params] = insertEpisode(ids[at] as string, id, episode)
      await tx.execute(sql, [...params])
      if (arrived[at]) {
        await tx.execute(MARK_PLAYED_FROM_APPLE_SQL, [
          Date.now(),
          id,
          episode.guid,
        ])
      }
    }
    for (const { id: episodeId, episode } of update) {
      const [sql, params] = updateEpisode(episodeId, episode)
      await tx.execute(sql, [...params])
    }
  })
  if (gone) return []
  // Kept only after the save worked, and not for a feed that moved: its next read starts over.
  if (movedTo === null && feed.mark) {
    await cachePut(markKey(id), markValue(show.feedUrl, feed.mark)).catch(
      (cause) => console.warn("Couldn't keep the feed's mark", cause),
    )
  }
  await settleArrived(
    show.feedUrl,
    insert.filter((_, at) => arrived[at]).map((episode) => episode.guid),
  )
  // A feed that says nothing new does not make every open screen read the library again.
  if (
    movedTo !== null ||
    feedChanged(show, feed, { inserted: insert.length, updated: update.length })
  ) {
    if (soon) notifyLibraryChangedSoon()
    else notifyLibraryChanged()
  }
  return newEpisodes(
    id,
    insert.filter((_, at) => !arrived[at]),
    ids.filter((_, at) => !arrived[at]),
    stored,
    Date.now(),
  )
}

/** How many feeds are read at once: enough to be quick, few enough to be kind to the phone. */
const FEEDS_AT_ONCE = 4

/**
 * Refreshes every show, four at a time. A show that fails does not stop the rest. The
 * screens are told once when the run is over, whatever the shows said on their own, so a
 * change that `feedChanged` missed still reaches them. `added` is every episode the refresh
 * added, in the shows' order. `onAdded` is called with each show's new episodes as soon as
 * that show is read, one call after the other, so a run that is cut short loses none of them;
 * the run is over only when the last call has finished. The Apple Podcasts list is read first,
 * but for no more than `appleWaitMs` (a pull-to-refresh reads it too); the automatic run reads
 * it itself and passes `appleSync: false`. A feed that has not changed since the last read is
 * skipped, unless `force` reads every one in full. When a whole batch of feeds is held up by
 * the connection (see connectionWatch.ts), the shows not yet read are not tried and come back
 * in `failed`.
 */
export async function refreshAllShows(
  options: {
    appleSync?: boolean
    /** How long to wait for the Apple Podcasts list, in milliseconds (30 s by default). */
    appleWaitMs?: number
    force?: boolean
    onAdded?: (added: NewEpisode[]) => Promise<void>
  } = {},
): Promise<{
  failed: string[]
  added: NewEpisode[]
}> {
  const failed: string[] = []
  const added: NewEpisode[] = []
  if (options.appleSync !== false) {
    const { syncApplePodcastsBriefly } = await import("./appleSync")
    await syncApplePodcastsBriefly(options.appleWaitMs)
  }
  const shows = feedShows(await listShows())
  // The saves of new episodes queue up, so a later one never finishes before an earlier one.
  let saving: Promise<void> = Promise.resolve()
  // On a connection that carries no data, every read waits out its 30 seconds: once a whole
  // batch is hung, the rest are not tried and are named as failed.
  const watch = connectionWatch(FEEDS_AT_ONCE)
  const results = await inParallel(
    shows,
    FEEDS_AT_ONCE,
    async (show, at) => {
      watch.start(at, Date.now())
      let batch: NewEpisode[]
      try {
        batch = await refreshShow(show.id, {
          force: options.force === true,
          soon: true,
        })
      } catch (cause) {
        watch.end(at, Date.now(), true)
        throw cause
      }
      watch.end(at, Date.now(), false)
      if (batch.length > 0 && options.onAdded) {
        const onAdded = options.onAdded
        const mine = saving.then(() => onAdded(batch))
        // A failed save is that show's failure; the saves after it still run.
        saving = mine.catch(() => undefined)
        await mine
      }
      return batch
    },
    () => watch.shouldGiveUp(Date.now()),
  )
  for (const [at, result] of results.entries()) {
    if (result.status === "fulfilled") added.push(...result.value)
    else failed.push((shows[at] as Show).title)
  }
  // Home leads with what is on the phone while a refresh finds no connection.
  reportConnection(
    connectionAfterRefresh({
      shows: shows.length,
      failed: failed.length,
      gaveUp: watch.shouldGiveUp(Date.now()),
    }),
  )
  notifyLibraryChanged()
  return { failed, added }
}

// MARK: Kept answers

/** An answer kept in the cache table, with when it was saved (milliseconds since 1970). */
export async function cacheGet(
  key: string,
): Promise<{ value: string; savedAt: number } | null> {
  const found = await rows("SELECT value, saved_at FROM cache WHERE key = ?", [
    key,
  ])
  const row = found[0]
  if (!row || typeof row["value"] !== "string") return null
  return { value: row["value"], savedAt: Number(row["saved_at"] ?? 0) }
}

export async function cachePut(key: string, value: string): Promise<void> {
  const db = await database()
  await db.execute(
    "INSERT OR REPLACE INTO cache (key, value, saved_at) VALUES (?, ?, ?)",
    [key, value, Date.now()],
  )
  // Answers older than a week are not read again; the transcripts among them are large.
  await db.execute(PRUNE_CACHE_SQL, [Date.now() - CACHE_KEEP_MS])
}
