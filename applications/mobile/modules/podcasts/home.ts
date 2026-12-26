// LOFI-FORK: the podcasts section's Home (see FORK.md).
//
// Pure rules for Home: the cards of Up Next, the order of the started and new episodes and of
// "Your Top Shows".
import { type ChartShow } from "./charts"
import { UP_NEXT_LIMIT } from "./homeSql"
import type { UpNextItem } from "./index"
import { type Show, type StoredEpisode } from "./library"
import { LOCAL_SHOW_ID } from "./localFiles"
import { episodeFromQueueItem } from "./playback"

export type ShelfEntry = {
  episode: StoredEpisode
  /**
   * "resume" for one in progress, "new" for the newest unplayed one of its show, "played" for a
   * played one still on the phone (the offline shelf only).
   */
  kind: "resume" | "new" | "played"
}

/** What a big card shows: an episode of a shelf, or one that waits in Up Next. */
export type CardEntry = ShelfEntry & {
  /** Its place in Up Next. `stored` is false when the library has no page for it. */
  queued?: { item: UpNextItem; stored: boolean }
}

const inProgress = (episode: StoredEpisode) =>
  !episode.played && episode.positionSeconds > 0

/** How many of Up Next Home shows; its own page has all of it. */
export const NEXT_LIMIT = 9

/**
 * Home's cards of Up Next: the first of the queue in its own order, which is Mo's. `rows` are the
 * library's episodes. Until those are read a card shows what the queue knows of its episode, so it
 * stands there at once and only its date comes later. An episode whose show is not in the library
 * stays like that.
 */
export function nextCards(
  queue: readonly UpNextItem[],
  rows: readonly StoredEpisode[],
  shows: ReadonlyMap<string, unknown>,
  limit = NEXT_LIMIT,
): CardEntry[] {
  const byId = new Map(rows.map((episode) => [episode.id, episode]))
  return queue.slice(0, limit).map((item) => {
    const row = byId.get(item.id)
    const episode = row ?? {
      ...episodeFromQueueItem(item),
      notes: item.notes ?? "",
    }
    return {
      episode,
      kind: episode.played ? "played" : inProgress(episode) ? "resume" : "new",
      queued: {
        item,
        stored: row !== undefined || shows.has(item.showId ?? ""),
      },
    }
  })
}

/** Larger first; a missing value last; ties by id so the order never jumps. */
function newestFirst(
  a: { id: string; at: number | null },
  b: { id: string; at: number | null },
): number {
  if (a.at === b.at) return a.id.localeCompare(b.id)
  if (a.at === null) return 1
  if (b.at === null) return -1
  return b.at - a.at
}

/**
 * Home's Up Next shelf from the candidates (`UP_NEXT_CANDIDATES_SQL`): episodes in progress,
 * the one played last first, then the newest unplayed episode of each followed show, newest
 * first. No episode twice, no more than `limit`, of which half is kept for new episodes however
 * many were started. An added file only counts while in progress, and only one "new" episode per
 * show.
 */
export function orderUpNextShelf(
  candidates: readonly StoredEpisode[],
  limit = UP_NEXT_LIMIT,
): ShelfEntry[] {
  const seen = new Set<string>()
  const resume: StoredEpisode[] = []
  const fresh = new Map<string, StoredEpisode>()
  for (const episode of candidates) {
    if (seen.has(episode.id) || episode.played || episode.archived) continue
    seen.add(episode.id)
    if (inProgress(episode)) {
      resume.push(episode)
    } else if (episode.showId !== LOCAL_SHOW_ID) {
      const best = fresh.get(episode.showId)
      if (
        !best ||
        newestFirst(
          { id: episode.id, at: episode.publishedAt },
          { id: best.id, at: best.publishedAt },
        ) < 0
      ) {
        fresh.set(episode.showId, episode)
      }
    }
  }
  resume.sort((a, b) =>
    newestFirst(
      { id: a.id, at: a.lastPlayedAt },
      { id: b.id, at: b.lastPlayedAt },
    ),
  )
  const added = [...fresh.values()].sort((a, b) =>
    newestFirst(
      { id: a.id, at: a.publishedAt },
      { id: b.id, at: b.publishedAt },
    ),
  )
  const kept = Math.min(added.length, Math.ceil(limit / 2))
  return [
    ...resume
      .slice(0, limit - kept)
      .map((episode) => ({ episode, kind: "resume" as const })),
    ...added.map((episode) => ({ episode, kind: "new" as const })),
  ].slice(0, limit)
}

/**
 * "Your Top Shows": the followed shows listened to most recently first, then the rest by
 * their newest episode (the show with none last), then by title. The Swift stats count time
 * only for the whole library, not per show, so recent plays are what ranks them.
 */
export function rankTopShows(
  shows: readonly Show[],
  lastPlayedAt: ReadonlyMap<string, number>,
  newestAt: ReadonlyMap<string, number | null>,
  limit = 12,
): Show[] {
  return shows
    .filter((show) => show.id !== LOCAL_SHOW_ID)
    .sort((a, b) => {
      const x = lastPlayedAt.get(a.id) ?? null
      const y = lastPlayedAt.get(b.id) ?? null
      if (x !== y) return x === null ? 1 : y === null ? -1 : y - x
      const n = newestAt.get(a.id) ?? null
      const m = newestAt.get(b.id) ?? null
      if (n !== m) return n === null ? 1 : m === null ? -1 : m - n
      return a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
    })
    .slice(0, limit)
}

/**
 * "You Might Like": the shows suggested for each followed category in turn, first the best of each,
 * then the second best, each show once.
 */
export function mightLike(
  suggestions: readonly { shows: readonly ChartShow[] }[],
  limit = 12,
): ChartShow[] {
  const longest = Math.max(0, ...suggestions.map(({ shows }) => shows.length))
  const byFeed = new Map<string, ChartShow>()
  for (let place = 0; place < longest; place += 1) {
    for (const { shows } of suggestions) {
      const show = shows[place]
      if (show && !byFeed.has(show.feedUrl)) byFeed.set(show.feedUrl, show)
    }
  }
  return [...byFeed.values()].slice(0, limit)
}
