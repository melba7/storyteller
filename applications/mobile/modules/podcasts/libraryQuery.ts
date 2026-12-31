// LOFI-FORK: the podcasts section's library reads (see FORK.md).
import type { StoredEpisode } from "./library"
import { serializeRules } from "./playlistRules"
import type { Playlist } from "./playlists"
import { sameData } from "./sameProps"

export type Query<T> = {
  data: T | undefined
  loading: boolean
  error: string | null
}

/** A finished read and the key it was made for. */
export type KeyedQuery<T> = Query<T> & { key: string }

/**
 * The keys of the reads that are kept for the next screen: the first screen's, made ready
 * while the app starts (see warmUp.ts), and the lists the Library tab and its pages only show.
 * Every one is a list a screen draws and never edits.
 */
export const LIBRARY_KEYS = {
  shows: "shows",
  showActivity: "show-activity",
  upNextShelf: "home-up-next",
  showPlays: "home-plays",
  showDates: "home-dates",
  latest: "latest",
  playlists: "playlists",
  playlistItemCounts: "playlist-item-counts",
  starred: "starred",
  recentShows: "recent-shows",
  history: "history",
  bookmarks: "bookmarks",
} as const

const SMART_COUNT_PREFIX = "smart-count:"

/** The key of the one read that counts these smart playlists, which changes with their rules. */
export function smartCountsKey(
  playlists: readonly Pick<Playlist, "id" | "rules">[],
): string {
  const each = playlists.map(
    ({ id, rules }) => `${id}:${serializeRules(rules)}`,
  )
  return `${SMART_COUNT_PREFIX}${each.join(" ")}`
}

// The last read of each of those keys, so a screen shows what the library held a moment ago
// at once (at launch, after the warm-up, or opened again) while it reads again. Other keys
// are not kept: a page that saves what it shows must start from a fresh read (a playlist's
// editor seeds its draft from the first data it sees, so `playlist:<id>` is never kept).
// The Library's smart playlist counts are kept too: a row only draws them.
const kept = new Map<string, unknown>()
const KEPT_KEYS = new Set<string>(Object.values(LIBRARY_KEYS))

function isKept(key: string): boolean {
  return KEPT_KEYS.has(key) || key.startsWith(SMART_COUNT_PREFIX)
}

// The lists that a page beside one of their episodes draws again (see podcasts/SourceList.tsx), and
// that Back shows again: a show's episodes, a smart playlist's, a hand-filled playlist's, and the
// episodes of a list of ids. Of each kind the last few are kept, least recently used out first.
// Each begins its keys with its own word, and a page only draws them.
const LISTS_KEPT = 5
const lastLists = [
  "episodes:",
  "smart:",
  "playlist-entries:",
  "episodes-by-ids:",
].map((prefix) => ({ prefix, reads: new Map<string, unknown>() }))

function lastListsOf(key: string): Map<string, unknown> | undefined {
  return lastLists.find(({ prefix }) => key.startsWith(prefix))?.reads
}

/** Keeps a finished read of a kept key for the next screen that asks for it. */
export function rememberRead(key: string, data: unknown): void {
  const lists = lastListsOf(key)
  if (isKept(key)) {
    kept.set(key, data)
  } else if (lists) {
    lists.delete(key)
    lists.set(key, data)
    for (const old of lists.keys()) {
      if (lists.size <= LISTS_KEPT) break
      lists.delete(old)
    }
  }
}

// The one episode a row hands over just before it opens the episode's page.
const HANDOVER_MS = 5000
let handedOver: { key: string; episode: StoredEpisode; at: number } | null =
  null

/**
 * A row has the whole episode already: it hands it over just before it opens the episode's
 * page, so the page draws at once while it reads again. It is used once, by the first screen
 * that asks for this episode within a few seconds.
 */
export function handOverEpisode(
  episode: StoredEpisode,
  now: number = Date.now(),
): void {
  handedOver = { key: `episode:${episode.id}`, episode, at: now }
}

// The read of the page under the finger. It goes with the library it was made in: once that has
// changed, the page reads for itself.
const AHEAD_MS = 2000
let ahead: {
  key: string
  version: number
  at: number
  read: Promise<unknown>
} | null = null

/**
 * Begins a page's read while the finger is still on what opens it, so that the page has it in its
 * first picture. It is the read the page makes anyway: `takeAhead` gives it to the page, which then
 * makes none of its own.
 */
export function readAhead(
  key: string,
  version: number,
  load: () => Promise<unknown>,
  now: number = Date.now(),
): void {
  const read = load()
  const begun = { key, version, at: now, read }
  ahead = begun
  read.then(
    (data) => {
      if (ahead === begun) rememberRead(key, data)
    },
    // The page reads for itself, and says what is wrong.
    () => {
      if (ahead === begun) ahead = null
    },
  )
}

/** The read that began under the finger, once, when it is this page's and still of this library. */
export function takeAhead<T>(
  key: string,
  version: number,
  now: number = Date.now(),
): Promise<T> | null {
  const begun = ahead
  if (begun?.key !== key) return null
  ahead = null
  const fits = begun.version === version && now - begun.at <= AHEAD_MS
  return fits ? (begun.read as Promise<T>) : null
}

/** For tests: forget every kept read. */
export function forgetReads(): void {
  kept.clear()
  for (const { reads } of lastLists) reads.clear()
  handedOver = null
  ahead = null
}

/** What a screen starts with: the kept read of this key, else loading. */
export function firstState<T>(
  key: string,
  now: number = Date.now(),
): KeyedQuery<T> {
  if (handedOver && handedOver.key === key) {
    const { episode, at } = handedOver
    handedOver = null
    if (now - at <= HANDOVER_MS) {
      return { key, data: episode as T, loading: false, error: null }
    }
  }
  const map = lastListsOf(key) ?? kept
  if (!map.has(key)) {
    return { key, data: undefined, loading: true, error: null }
  }
  return { key, data: map.get(key) as T, loading: false, error: null }
}

/**
 * What a screen shows for `key`. A read made for another key (the page before, or the
 * empty placeholder read while an id was still unknown) is not this key's answer, so the
 * screen shows this key's kept read, or loading, instead of the old rows or a wrong
 * "nothing here".
 */
export function queryForKey<T>(state: KeyedQuery<T>, key: string): Query<T> {
  if (state.key !== key) {
    const { data, loading, error } = firstState<T>(key)
    return { data, loading, error }
  }
  return { data: state.data, loading: state.loading, error: state.error }
}

/** `sameData`, which also looks into a map (some reads answer with one). */
function sameRead(a: unknown, b: unknown): boolean {
  if (!(a instanceof Map) || !(b instanceof Map)) return sameData(a, b)
  return (
    a.size === b.size &&
    [...a].every(([id, value]) => b.has(id) && sameData(value, b.get(id)))
  )
}

/**
 * The state after a read of `key` ended. A read that found what the screen already shows
 * keeps the very same state, so the screen does not draw again.
 */
export function afterRead<T>(
  state: KeyedQuery<T>,
  key: string,
  data: T,
): KeyedQuery<T> {
  const unchanged =
    state.key === key &&
    !state.loading &&
    state.error === null &&
    sameRead(state.data, data)
  return unchanged ? state : { key, data, loading: false, error: null }
}

/**
 * The state after a read of `key` failed. A screen already showing this key's rows keeps them
 * (the next change reads again), and only a screen with nothing to show gets the error text.
 * A list's partial row (see `StoredEpisode.partial`) is not the whole answer: it stays up with
 * the error, so the page can say what is missing.
 */
export function afterFailedRead<T>(
  state: KeyedQuery<T>,
  key: string,
  error: string,
): KeyedQuery<T> {
  if (state.key === key && state.data !== undefined) {
    const partial = (state.data as { partial?: unknown } | null)?.partial
    return {
      key,
      data: state.data,
      loading: false,
      error: partial ? error : null,
    }
  }
  return { key, data: undefined, loading: false, error }
}
