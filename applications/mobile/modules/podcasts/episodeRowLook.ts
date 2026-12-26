// LOFI-FORK: the podcasts section's episode row and show page rules (see FORK.md).
//
// Pure functions for Apple's look: the grey date line of an episode row, the short length in
// its capsule, plain text from HTML notes, how often a show publishes, the line under a show's
// description, and the show page's filter.
import { cadenceWord } from "./cadence"
import { shortLength, spokenLength } from "./lengths"
import { type StoredEpisode } from "./library"
import { type ListSource } from "./listSource"
import { ownTime } from "./listenSpeed"
import { withoutLinks } from "./notesLinks"
import type { PlaylistRules } from "./playlistRules"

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

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/**
 * An episode's date the way Apple writes it: "12m ago" and "5h ago" for the first day, then
 * "Oct 6", with the year ("Oct 6, 2023") when it is not this year's. Empty with no date. A date
 * in the future reads as just that date.
 */
export function dateWords(publishedAt: number | null, now: number): string {
  if (publishedAt === null) return ""
  const date = new Date(publishedAt)
  if (Number.isNaN(date.getTime())) return ""
  const age = now - publishedAt
  if (age >= 0 && age < DAY) {
    if (age < HOUR) return `${Math.max(1, Math.floor(age / MINUTE))}m ago`
    return `${Math.floor(age / HOUR)}h ago`
  }
  const text = `${MONTHS[date.getMonth()]} ${date.getDate()}`
  return date.getFullYear() === new Date(now).getFullYear()
    ? text
    : `${text}, ${date.getFullYear()}`
}

/** "S2 E5", "S2", "E5" or empty, from the feed's season and episode numbers. */
export function seasonEpisode(
  season: number | null,
  number: number | null,
): string {
  return [
    season === null ? "" : `S${season}`,
    number === null ? "" : `E${number}`,
  ]
    .filter((part) => part !== "")
    .join(" ")
}

/** The parts of a row's grey line: "Played" for a played one, the date, season and episode. */
export function dateLineParts(
  episode: Pick<StoredEpisode, "publishedAt" | "season" | "number" | "played">,
  now: number,
): string[] {
  return [
    episode.played ? "Played" : "",
    dateWords(episode.publishedAt, now),
    seasonEpisode(episode.season, episode.number),
  ].filter((part) => part !== "")
}

/** What the small sign before the date can say. "Played" is also a word of that line. */
export type RowSign = "played" | "saved" | "video"

const SIGNS: readonly RowSign[] = ["played", "saved", "video"]

/**
 * The one sign before a row's date: the check of a played episode, else the bookmark of a saved one,
 * else the sign of a video. `own` are the signs its page is made of (see `ownSigns`).
 */
export function rowSign(
  has: Record<RowSign, boolean>,
  own: readonly RowSign[] = [],
): RowSign | null {
  return SIGNS.find((sign) => has[sign] && !own.includes(sign)) ?? null
}

/**
 * The signs a list is made of, which would say the same on every row: the bookmark in Saved, the
 * check in History, and in a playlist what its rules ask of every episode.
 */
export function ownSigns(
  source: ListSource | undefined,
  rules?: Pick<PlaylistRules, "played" | "starredOnly"> | undefined,
): RowSign[] {
  if (source === "saved") return ["saved"]
  if (source === "history") return ["played"]
  const own: RowSign[] = []
  if (rules?.starredOnly) own.push("saved")
  if (rules?.played.join() === "played") own.push("played")
  return own
}

/**
 * What the capsule on a row says: the length, or the time left at the speed for an episode that
 * was started (with its progress, 0 to 1). A played one starts over, so it has its length again;
 * the line above its title says that it was played.
 */
export function capsuleLook(
  episode: Pick<
    StoredEpisode,
    "durationSeconds" | "positionSeconds" | "played"
  >,
  speed = 1,
): {
  label: string
  progress: number | null
  /** The label where it stands alone: "12m left" for one that was started. */
  words: string
  /** The same for VoiceOver. */
  spoken: string
} {
  const { durationSeconds: duration, positionSeconds: position } = episode
  if (
    !episode.played &&
    duration !== null &&
    duration > 0 &&
    position > 0 &&
    position < duration
  ) {
    const left = ownTime(duration - position, speed)
    const label = shortLength(left)
    return {
      label,
      progress: Math.min(1, position / duration),
      words: `${label} left`,
      spoken: `${spokenLength(left)} left`,
    }
  }
  const label = shortLength(duration)
  return { label, progress: null, words: label, spoken: spokenLength(duration) }
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  ndash: "–",
  mdash: "—",
  hellip: "…",
}

/** Plain text from HTML show notes: tags dropped, entities read, white space made single. */
export function stripHtml(html: string): string {
  return withoutLinks(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6])\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
      if (name.startsWith("#")) {
        const code =
          name[1] === "x" || name[1] === "X"
            ? parseInt(name.slice(2), 16)
            : parseInt(name.slice(1), 10)
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : whole
      }
      const key = name.toLowerCase()
      // Own entries only: `&constructor;` must not reach Object.prototype.
      return Object.prototype.hasOwnProperty.call(ENTITIES, key)
        ? (ENTITIES[key] ?? whole)
        : whole
    })
    .replace(/\s+/g, " ")
    .trim()
}

/** How often a show publishes ("Weekly"), from its episode dates; see `cadenceWord`. */
export function updateFrequency(
  dates: readonly (number | null)[],
  now: number,
): string {
  return cadenceWord(dates, now)
}

// MARK: The show page's filter

export type EpisodeFilter =
  | "all"
  | "unplayed"
  | "downloaded"
  | "saved"
  | "archived"

export const EPISODE_FILTERS: { id: EpisodeFilter; title: string }[] = [
  { id: "unplayed", title: "Unplayed" },
  { id: "all", title: "All Episodes" },
  { id: "downloaded", title: "Downloaded" },
  { id: "saved", title: "Saved" },
  { id: "archived", title: "Archived" },
]

/** The episodes a filter lets through. `downloaded` holds the ids of finished downloads. */
export function filterEpisodes(
  episodes: readonly StoredEpisode[],
  filter: EpisodeFilter,
  downloaded: ReadonlySet<string>,
): StoredEpisode[] {
  switch (filter) {
    case "all":
      return [...episodes]
    case "unplayed":
      return episodes.filter((episode) => !episode.played)
    case "downloaded":
      return episodes.filter((episode) => downloaded.has(episode.id))
    case "saved":
      return episodes.filter((episode) => episode.starredAt !== null)
    case "archived":
      return episodes.filter((episode) => episode.archived)
  }
}

// MARK: The show page's play button

/**
 * What the show page's white capsule plays: the episode of the show that was started and not
 * finished (the one played last), as "resume"; else the newest one that isn't archived, as
 * "latest". Null for a show with no episodes.
 */
export function showPlayTarget(
  episodes: readonly StoredEpisode[],
): { episode: StoredEpisode; kind: "resume" | "latest" } | null {
  let resume: StoredEpisode | null = null
  for (const episode of episodes) {
    if (episode.played || !(episode.positionSeconds > 0)) continue
    if ((episode.lastPlayedAt ?? 0) >= (resume?.lastPlayedAt ?? 0)) {
      resume = episode
    }
  }
  if (resume) return { episode: resume, kind: "resume" }
  let latest: StoredEpisode | null = null
  for (const episode of episodes) {
    if (episode.archived) continue
    if (
      (episode.publishedAt ?? -Infinity) > (latest?.publishedAt ?? -Infinity) ||
      !latest
    ) {
      latest = episode
    }
  }
  return latest ? { episode: latest, kind: "latest" } : null
}
