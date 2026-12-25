// LOFI-FORK: the podcasts section's smart playlists (see FORK.md).
//
// Pure rules: what a smart playlist asks for, how that becomes a database query, how it is
// sorted, what is filtered afterwards (what is on the phone is not in the database), and
// how it reads in words. The database calls are in dbPlaylists.ts.
import { shortLength } from "./lengths"

export type PlayedState = "unplayed" | "inProgress" | "played"
export type Release =
  | "day"
  | "threeDays"
  | "week"
  | "twoWeeks"
  | "month"
  | "any"
export type DownloadedFilter = "any" | "downloaded" | "notDownloaded"
export type PlaylistSort = "newest" | "oldest" | "shortest" | "longest"

export type PlaylistRules = {
  /** The shows to take episodes from; null for every show. */
  showIds: string[] | null
  /** The played states to take; none chosen means any. */
  played: PlayedState[]
  release: Release
  /** Only episodes shorter than this many minutes, or null. */
  shorterThan: number | null
  /** Only episodes longer than this many minutes, or null. */
  longerThan: number | null
  downloaded: DownloadedFilter
  starredOnly: boolean
}

export const DEFAULT_RULES: PlaylistRules = {
  showIds: null,
  played: [],
  release: "any",
  shorterThan: null,
  longerThan: null,
  downloaded: "any",
  starredOnly: false,
}

export const PLAYED_CHOICES: { id: PlayedState; title: string }[] = [
  { id: "unplayed", title: "Unplayed" },
  { id: "inProgress", title: "In Progress" },
  { id: "played", title: "Played" },
]

export const RELEASE_CHOICES: { id: Release; title: string }[] = [
  { id: "day", title: "Last 24 Hours" },
  { id: "threeDays", title: "Last 3 Days" },
  { id: "week", title: "Last Week" },
  { id: "twoWeeks", title: "Last 2 Weeks" },
  { id: "month", title: "Last Month" },
  { id: "any", title: "Any Time" },
]

export const DOWNLOADED_CHOICES: { id: DownloadedFilter; title: string }[] = [
  { id: "any", title: "Either" },
  { id: "downloaded", title: "Downloaded" },
  { id: "notDownloaded", title: "Not Downloaded" },
]

export const SORT_CHOICES: { id: PlaylistSort; title: string }[] = [
  { id: "newest", title: "Newest First" },
  { id: "oldest", title: "Oldest First" },
  { id: "shortest", title: "Shortest First" },
  { id: "longest", title: "Longest First" },
]

const DAY_MS = 24 * 60 * 60 * 1000
const RELEASE_MS: Record<Exclude<Release, "any">, number> = {
  day: DAY_MS,
  threeDays: 3 * DAY_MS,
  week: 7 * DAY_MS,
  twoWeeks: 14 * DAY_MS,
  month: 30 * DAY_MS,
}

// MARK: Reading and saving

function oneOf<T extends string>(
  value: unknown,
  choices: readonly { id: T }[],
  fallback: T,
): T {
  return choices.find((choice) => choice.id === value)?.id ?? fallback
}

function minutes(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null
}

/** The saved rules; a missing, broken or partial value falls back to the defaults. */
export function parseRules(saved: unknown): PlaylistRules {
  let value: unknown = saved
  if (typeof saved === "string") {
    try {
      value = JSON.parse(saved)
    } catch {
      return DEFAULT_RULES
    }
  }
  if (typeof value !== "object" || value === null) return DEFAULT_RULES
  const record = value as Record<string, unknown>
  const showIds = record["showIds"]
  const played = record["played"]
  return {
    showIds: Array.isArray(showIds)
      ? showIds.filter((id): id is string => typeof id === "string")
      : null,
    played: Array.isArray(played)
      ? PLAYED_CHOICES.map((choice) => choice.id).filter((id) =>
          played.includes(id),
        )
      : [],
    release: oneOf(record["release"], RELEASE_CHOICES, "any"),
    shorterThan: minutes(record["shorterThan"]),
    longerThan: minutes(record["longerThan"]),
    downloaded: oneOf(record["downloaded"], DOWNLOADED_CHOICES, "any"),
    starredOnly: record["starredOnly"] === true,
  }
}

export function serializeRules(rules: PlaylistRules): string {
  return JSON.stringify(rules)
}

export function parseSort(value: unknown): PlaylistSort {
  return oneOf(value, SORT_CHOICES, "newest")
}

// MARK: The query

const PLAYED_SQL: Record<PlayedState, string> = {
  unplayed: "(played = 0 AND position_seconds = 0)",
  inProgress: "(played = 0 AND position_seconds > 0)",
  played: "played = 1",
}

/**
 * The conditions of the rules on the episodes table. Archived episodes never match. An
 * episode with no date never matches a release window, and one with no length never matches
 * a length limit. "Downloaded" is not here (see filterDownloaded).
 */
export function rulesWhere(
  rules: PlaylistRules,
  now: number,
): { where: string; params: (string | number)[] } {
  // The unary plus keeps SQLite from walking an index to test `archived`, which nearly every
  // episode passes, so it reads the table once. A release window keeps the plain test, which
  // lets SQLite use `episodes_latest`, the index of unarchived episodes by date.
  const conditions = [
    rules.release === "any" ? "+archived = 0" : "archived = 0",
  ]
  const params: (string | number)[] = []
  if (rules.showIds !== null) {
    if (rules.showIds.length === 0) conditions.push("0 = 1")
    else {
      conditions.push(`show_id IN (${rules.showIds.map(() => "?").join(", ")})`)
      params.push(...rules.showIds)
    }
  }
  if (rules.played.length > 0 && rules.played.length < PLAYED_CHOICES.length) {
    conditions.push(
      `(${rules.played.map((state) => PLAYED_SQL[state]).join(" OR ")})`,
    )
  }
  if (rules.release !== "any") {
    conditions.push("published_at >= ?")
    params.push(now - RELEASE_MS[rules.release])
  }
  if (rules.shorterThan !== null) {
    conditions.push("duration_seconds < ?")
    params.push(rules.shorterThan * 60)
  }
  if (rules.longerThan !== null) {
    conditions.push("duration_seconds > ?")
    params.push(rules.longerThan * 60)
  }
  if (rules.starredOnly) conditions.push("starred_at IS NOT NULL")
  return { where: conditions.join(" AND "), params }
}

const ORDER_SQL: Record<PlaylistSort, string> = {
  newest: "published_at IS NULL, published_at DESC",
  oldest: "published_at IS NULL, published_at ASC",
  shortest: "duration_seconds IS NULL, duration_seconds ASC",
  longest: "duration_seconds IS NULL, duration_seconds DESC",
}

/** How many episodes a smart playlist's page reads (and so shows, and Select All reaches). */
export const PLAYLIST_PAGE_LIMIT = 500

/**
 * The whole query: the episodes the rules take, in the playlist's order. A `limit` keeps a
 * broad playlist from reading a whole big library with its notes; it is not applied with the
 * "downloaded" rule, which is applied to the rows afterwards (see filterDownloaded) and would
 * lose the matches past the limit.
 */
export function playlistQuery(
  rules: PlaylistRules,
  sort: PlaylistSort,
  now: number,
  limit?: number,
): { sql: string; params: (string | number)[] } {
  const query = playlistSelect("*", rules, sort, now)
  if (limit === undefined || rules.downloaded !== "any") return query
  return { ...query, sql: `${query.sql} LIMIT ${Math.floor(limit)}` }
}

/**
 * True when a playlist's page may show only the first `PLAYLIST_PAGE_LIMIT` episodes of more:
 * it read as many rows as the limit lets it (the "downloaded" rule reads every row).
 */
export function pageCapped(
  rules: Pick<PlaylistRules, "downloaded">,
  shown: number,
): boolean {
  return rules.downloaded === "any" && shown >= PLAYLIST_PAGE_LIMIT
}

/** The same query with only each episode's id, enough to count the episodes without reading them. */
export function playlistIdsQuery(
  rules: PlaylistRules,
  sort: PlaylistSort,
  now: number,
): { sql: string; params: (string | number)[] } {
  return playlistSelect("id", rules, sort, now)
}

function playlistSelect(
  columns: string,
  rules: PlaylistRules,
  sort: PlaylistSort,
  now: number,
): { sql: string; params: (string | number)[] } {
  const { where, params } = rulesWhere(rules, now)
  return {
    sql: `SELECT ${columns} FROM episodes WHERE ${where} ORDER BY ${ORDER_SQL[sort]}, published_at DESC, id`,
    params,
  }
}

/** Keeps the episodes the "downloaded" rule allows, in order. `onPhone` holds finished downloads. */
export function filterDownloaded<T extends { id: string }>(
  episodes: readonly T[],
  rules: Pick<PlaylistRules, "downloaded">,
  onPhone: ReadonlySet<string>,
): T[] {
  if (rules.downloaded === "any") return [...episodes]
  const wanted = rules.downloaded === "downloaded"
  return episodes.filter((episode) => onPhone.has(episode.id) === wanted)
}

// MARK: Words

/** What the rules ask for in a few words ("Unplayed · Last 2 weeks · Saved"). */
export function describeRules(
  rules: PlaylistRules,
  showCount?: number,
): string {
  return rulePills(rules, showCount).join(" · ")
}

/** The same under the playlist's title, or nothing where the title says just that ("In Progress"). */
export function rulesUnderTitle(
  rules: PlaylistRules,
  title: string,
): string | undefined {
  const words = describeRules(rules)
  return words.toLowerCase() === title.trim().toLowerCase() ? undefined : words
}

/**
 * The rules with only the shows still followed. Unfollowing a show does not edit the
 * playlists that picked it, so a playlist can name shows the library no longer has.
 */
export function followedOnly(
  rules: PlaylistRules,
  followed: readonly string[],
): PlaylistRules {
  if (rules.showIds === null) return rules
  const kept = rules.showIds.filter((id) => followed.includes(id))
  return kept.length === rules.showIds.length
    ? rules
    : { ...rules, showIds: kept }
}

/** A choice's title among other words: "Last 2 Weeks" in a menu is "Last 2 weeks" in a line. */
const inLine = (title: string) => title.charAt(0) + title.slice(1).toLowerCase()

/** The same words, one for each rule, to show as pills; "Every episode" when there are none. */
export function rulePills(rules: PlaylistRules, showCount?: number): string[] {
  const parts: string[] = []
  if (rules.showIds !== null) {
    const count = showCount ?? rules.showIds.length
    parts.push(count === 1 ? "1 show" : `${count} shows`)
  }
  if (rules.played.length > 0 && rules.played.length < PLAYED_CHOICES.length) {
    parts.push(
      PLAYED_CHOICES.filter((c) => rules.played.includes(c.id))
        .map((c) => inLine(c.title))
        .join(" or "),
    )
  }
  if (rules.release !== "any") {
    parts.push(
      inLine(RELEASE_CHOICES.find((c) => c.id === rules.release)?.title ?? ""),
    )
  }
  if (rules.shorterThan !== null)
    parts.push(`Under ${shortLength(rules.shorterThan * 60)}`)
  if (rules.longerThan !== null)
    parts.push(`Over ${shortLength(rules.longerThan * 60)}`)
  if (rules.downloaded !== "any") {
    parts.push(
      rules.downloaded === "downloaded" ? "Downloaded" : "Not downloaded",
    )
  }
  if (rules.starredOnly) parts.push("Saved")
  return parts.length === 0 ? ["Every episode"] : parts
}

// MARK: Auto-download

/** How many of a playlist's first episodes are kept downloaded. */
export const AUTO_DOWNLOAD_LIMIT = 5

type Downloadable = {
  id: string
  showId: string
  audioUrl: string
  audioType: string
  played?: boolean
}

/**
 * The episodes to download for the playlists that ask for it: each playlist's first
 * `AUTO_DOWNLOAD_LIMIT` episodes, in the playlists' order, once each, leaving out what is
 * already on the phone, on its way or failed (`known`). `matches` is playlist id to its
 * episodes in order. A playlist of episodes that are "Not downloaded" is skipped (it would
 * download the whole library, five at a time). With `skipPlayed`, played episodes are left
 * out too, so deleting played downloads does not start a fight with this.
 */
export function playlistDownloads<T extends Downloadable>(
  playlists: readonly {
    id: string
    autoDownload: boolean
    rules?: Pick<PlaylistRules, "downloaded">
  }[],
  matches: ReadonlyMap<string, readonly T[]>,
  known: ReadonlySet<string>,
  skipPlayed = false,
): T[] {
  const picked = new Map<string, T>()
  for (const playlist of playlists) {
    if (!playlist.autoDownload) continue
    if (playlist.rules?.downloaded === "notDownloaded") continue
    const wanted = (matches.get(playlist.id) ?? []).filter(
      (episode) => !(skipPlayed && episode.played === true),
    )
    for (const episode of wanted.slice(0, AUTO_DOWNLOAD_LIMIT)) {
      if (!known.has(episode.id) && !picked.has(episode.id)) {
        picked.set(episode.id, episode)
      }
    }
  }
  return [...picked.values()]
}
