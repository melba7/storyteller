// LOFI-FORK: the podcasts section's library rules (see FORK.md).
//
// Pure functions: what a show and an episode are, merging a
// refreshed feed into the stored episodes, sorting, and how dates and lengths read.
// Nothing here touches the database (db.ts does) or the screen.
import type { PodcastFeedEpisode, PodcastFunding, PodcastPerson } from "./index"
import { ownTime } from "./listenSpeed"
import { fundingFromJson, peopleFromJson, samePeople, toJson } from "./people"
import { type ShowSettings, showSettingsFromRow } from "./showSettings"
import { chooseTranscript } from "./transcriptChoice"

export type Show = {
  id: string
  feedUrl: string
  title: string
  author: string | null
  description: string
  imageUrl: string | null
  link: string | null
  language: string | null
  /** Milliseconds since 1970. */
  addedAt: number
  refreshedAt: number
  /** "#rrggbb": the main colour of the artwork, once the player has worked it out. */
  artworkColor: string | null
  /** Where the listener put the show in "Your order", or null when not placed yet. */
  ownPosition: number | null
  /**
   * The feed's `itunes:category` names: each top-level one, then "Top › Sub" ones. Empty
   * until the feed has been read since categories were added.
   */
  categories: string[]
  /** The feed's `podcast:funding` links. Empty until the feed has been read since P6b. */
  funding: PodcastFunding[]
  /** The feed's `podcast:person` tags for the whole show. */
  people: PodcastPerson[]
  /** The show's own settings (skips, speed, new episodes, archiving, the page's view). */
  settings: ShowSettings
}

/** An episode as the feed gives it (what the Swift side returns). */
export type FetchedEpisode = {
  guid: string
  title: string
  /** Milliseconds since 1970, or null when the feed has no date. */
  publishedAt: number | null
  durationSeconds: number | null
  notes: string
  audioUrl: string
  audioType: string
  audioBytes: number | null
  imageUrl: string | null
  season: number | null
  number: number | null
  /** The feed's own transcript (best format, see chooseTranscript), or null. */
  transcriptUrl: string | null
  transcriptType: string | null
  /** The feed's `podcast:chapters` JSON file (Podcasting 2.0), or null. */
  chaptersUrl: string | null
  /** The episode's own `podcast:person` tags; none means the show's apply. */
  people: PodcastPerson[]
}

export type StoredEpisode = FetchedEpisode & {
  id: string
  showId: string
  /** Where the listener left off, in seconds. */
  positionSeconds: number
  played: boolean
  /** Milliseconds since 1970, or null when it was never played. */
  lastPlayedAt: number | null
  /** Put away: hidden on the show page unless asked for, and its download is deleted. */
  archived: boolean
  /** Milliseconds since 1970 when it was starred, or null when it is not. */
  starredAt: number | null
  /**
   * Set on a list's row (`listEpisodeFromRow`): its notes are only the start and its people are
   * not read. Whatever shows or keeps those reads the whole row first.
   */
  partial?: true
}

// MARK: Refreshing

const FETCHED_KEYS: (keyof FetchedEpisode)[] = [
  "title",
  "publishedAt",
  "durationSeconds",
  "notes",
  "audioUrl",
  "audioType",
  "audioBytes",
  "imageUrl",
  "season",
  "number",
  "transcriptUrl",
  "transcriptType",
  "chaptersUrl",
]

function unchanged(stored: StoredEpisode, fetched: FetchedEpisode): boolean {
  return (
    FETCHED_KEYS.every((key) => stored[key] === fetched[key]) &&
    samePeople(stored.people, fetched.people)
  )
}

/**
 * Which fetched episodes to insert (new guids) and which stored ones to update (same
 * guid, something changed). A guid the feed repeats counts once, the first time. An
 * episode that left the feed is never deleted.
 *
 * A fetched episode with an unknown guid first looks for a stored episode whose guid is no
 * longer in the feed and that has the same audio address with the same title or date, or
 * else the same title and date. That row takes the new guid (the update carries it), so a
 * host that rewrites its guids does not store every episode twice. The audio address alone
 * is not enough: a feed can point every item at one stream. A stored row is taken at most
 * once.
 */
export function mergeEpisodes(
  existing: StoredEpisode[],
  fetched: FetchedEpisode[],
): {
  insert: FetchedEpisode[]
  update: { id: string; episode: FetchedEpisode }[]
} {
  const byGuid = new Map(existing.map((episode) => [episode.guid, episode]))
  const seen = new Set<string>()
  const fresh: FetchedEpisode[] = []
  const update: { id: string; episode: FetchedEpisode }[] = []
  for (const episode of fetched) {
    if (seen.has(episode.guid)) continue
    seen.add(episode.guid)
    const stored = byGuid.get(episode.guid)
    if (!stored) fresh.push(episode)
    else if (!unchanged(stored, episode))
      update.push({ id: stored.id, episode })
  }
  const gone = existing.filter((episode) => !seen.has(episode.guid))
  const moved = new Set<FetchedEpisode>()
  const take = (
    episode: FetchedEpisode,
    matches: (stored: StoredEpisode) => boolean,
  ) => {
    const at = gone.findIndex(matches)
    if (at < 0) return
    const [stored] = gone.splice(at, 1)
    if (stored) update.push({ id: stored.id, episode })
    moved.add(episode)
  }
  for (const episode of fresh) {
    if (episode.audioUrl === "") continue
    take(
      episode,
      (stored) =>
        stored.audioUrl === episode.audioUrl &&
        (stored.title === episode.title ||
          stored.publishedAt === episode.publishedAt),
    )
  }
  for (const episode of fresh) {
    if (moved.has(episode) || episode.title === "") continue
    if (episode.publishedAt === null) continue
    take(
      episode,
      (stored) =>
        stored.title === episode.title &&
        stored.publishedAt === episode.publishedAt,
    )
  }
  return { insert: fresh.filter((episode) => !moved.has(episode)), update }
}

// MARK: Sorting and reading

/** Newest first, undated last. Episodes with the same date keep their order. */
export function sortEpisodes<T extends { publishedAt: number | null }>(
  episodes: T[],
): T[] {
  return episodes
    .map((episode, index) => ({ episode, index }))
    .sort((a, b) => {
      const left = a.episode.publishedAt
      const right = b.episode.publishedAt
      if (left === right) return a.index - b.index
      if (left === null) return 1
      if (right === null) return -1
      return right - left
    })
    .map(({ episode }) => episode)
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

/** "Jan 2, 2023", in the phone's time zone. Empty when there is no date. */
export function formatEpisodeDate(publishedAt: number | null): string {
  if (publishedAt === null) return ""
  const date = new Date(publishedAt)
  if (Number.isNaN(date.getTime())) return ""
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`
}

/** "42 min", "1 h 5 min", "2 h". Empty when the length is unknown. */
export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return ""
  const minutes = Math.max(1, Math.round(seconds / 60))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${minutes} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

/**
 * What an episode row says about its length: "Played", the time left at the speed for one in
 * progress ("12 min left"), or the full length.
 */
export function formatEpisodeLength(
  episode: Pick<
    StoredEpisode,
    "durationSeconds" | "positionSeconds" | "played"
  >,
  speed = 1,
): string {
  if (episode.played) return "Played"
  const { durationSeconds: duration, positionSeconds: position } = episode
  if (duration !== null && position > 0 && position < duration) {
    const left = formatDuration(ownTime(duration - position, speed))
    return left === "" ? "" : `${left} left`
  }
  return formatDuration(duration)
}

// MARK: Reading a feed

function orNull<T>(value: T | null | undefined): T | null {
  return value ?? null
}

/** A feed's episode with every missing value made null. */
export function fetchedEpisode(episode: PodcastFeedEpisode): FetchedEpisode {
  const chosen = chooseTranscript(episode.transcripts)
  return {
    guid: episode.guid,
    title: episode.title,
    publishedAt: orNull(episode.publishedAt),
    durationSeconds: orNull(episode.durationSeconds),
    notes: episode.notes,
    audioUrl: episode.audioUrl,
    audioType: episode.audioType,
    audioBytes: orNull(episode.audioBytes),
    imageUrl: orNull(episode.imageUrl),
    season: orNull(episode.season),
    number: orNull(episode.number),
    transcriptUrl: chosen?.url ?? null,
    transcriptType: chosen?.type ?? null,
    chaptersUrl: orNull(episode.chaptersUrl),
    people: peopleFromJson(toJson(episode.people)),
  }
}

// MARK: Database rows

type Row = Record<string, unknown>

function str(value: unknown): string {
  return typeof value === "string" ? value : ""
}

function strOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null
}

function numOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

/** Reads the saved JSON list of names. Anything that isn't a list of text gives none. */
export function categoriesFromJson(value: unknown): string[] {
  if (typeof value !== "string") return []
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((name): name is string => typeof name === "string")
  } catch {
    return []
  }
}

export function showFromRow(row: Row): Show {
  return {
    id: str(row["id"]),
    feedUrl: str(row["feed_url"]),
    title: str(row["title"]),
    author: strOrNull(row["author"]),
    description: str(row["description"]),
    imageUrl: strOrNull(row["image_url"]),
    link: strOrNull(row["link"]),
    language: strOrNull(row["language"]),
    addedAt: numOrNull(row["added_at"]) ?? 0,
    refreshedAt: numOrNull(row["refreshed_at"]) ?? 0,
    artworkColor: strOrNull(row["artwork_color"]),
    ownPosition: numOrNull(row["own_position"]),
    categories: categoriesFromJson(row["categories"]),
    funding: fundingFromJson(row["funding"]),
    people: peopleFromJson(row["people"]),
    settings: showSettingsFromRow(row),
  }
}

/**
 * What a cut can leave unfinished at the end of notes: a style or script, a tag, an entity or a
 * link. `stripHtml` would show any of them as words.
 */
const UNFINISHED = [
  /<(script|style)\b(?![\s\S]*<\/\1>)[\s\S]*$/i,
  /<[a-z/!][^<>]*$/i,
  /&#?[a-z0-9]*$/i,
  /\[[^\]\n]*(\]\([^)\s]*)?$/,
]

/** An episode from a list's read (`SHOW_EPISODES_SQL`): `partial`, see `StoredEpisode`. */
export function listEpisodeFromRow(row: Row): StoredEpisode {
  const episode = episodeFromRow(row)
  if (row["notes_cut"] === 1) {
    for (const end of UNFINISHED) {
      episode.notes = episode.notes.replace(end, "")
    }
  }
  return { ...episode, partial: true }
}

/** A list's row with the full notes and people of the whole row. */
export function withFullText(
  row: StoredEpisode,
  full: StoredEpisode,
): StoredEpisode {
  const { partial: _partial, ...episode } = row
  return { ...episode, notes: full.notes, people: full.people }
}

export function episodeFromRow(row: Row): StoredEpisode {
  return {
    id: str(row["id"]),
    showId: str(row["show_id"]),
    guid: str(row["guid"]),
    title: str(row["title"]),
    publishedAt: numOrNull(row["published_at"]),
    durationSeconds: numOrNull(row["duration_seconds"]),
    notes: str(row["notes"]),
    audioUrl: str(row["audio_url"]),
    audioType: str(row["audio_type"]),
    audioBytes: numOrNull(row["audio_bytes"]),
    imageUrl: strOrNull(row["image_url"]),
    season: numOrNull(row["season"]),
    number: numOrNull(row["number"]),
    transcriptUrl: strOrNull(row["transcript_url"]),
    transcriptType: strOrNull(row["transcript_type"]),
    chaptersUrl: strOrNull(row["chapters_url"]),
    people: peopleFromJson(row["people"]),
    positionSeconds: Math.max(0, numOrNull(row["position_seconds"]) ?? 0),
    played: row["played"] === 1 || row["played"] === true,
    lastPlayedAt: numOrNull(row["last_played_at"]),
    archived: row["archived"] === 1 || row["archived"] === true,
    starredAt: numOrNull(row["starred_at"]),
  }
}
