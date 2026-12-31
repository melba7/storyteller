// LOFI-FORK: the podcasts section's teaching files from the Mac (see FORK.md).
//
// The Mac writes ten teaching files and a list of them, `Podcasts/teaching.json`, into the
// linked folder (docs/PODCASTS-ADS-TEACHING.md). These are the rules for which files the phone
// fetches and for the table of feeds it sends to the native side. Nothing here touches the
// folder or the native modules (teachingSync.ts does).
import { type AppleExport, feedKey } from "./applePodcasts"
import { feedShows } from "./localFiles"

export const TEACHING_LIST_FILE = "Podcasts/teaching.json"

/**
 * The files the Mac may teach with, in the order they are fetched. The Mac's teach_publish.py
 * writes the same ten (its test compares the two lists) and the phone's `PodcastTeaching` takes
 * the same ten.
 */
export const TEACHING_NAMES = [
  "ad-model.json",
  "ad-library.json",
  "show-habits.json",
  "ad-sounds.json",
  "ad-meaning.json",
  "show-settings.json",
  "ahead-ads.json",
  "ad-cues.json",
  "ad-net.bin",
  "ad-reader.bin",
] as const

export type TeachingName = (typeof TEACHING_NAMES)[number]

/**
 * The ad net and the ad reader: numbers, not text, and too big to go through JavaScript, so they are
 * handed over as files.
 */
export const BIG_FILES = [
  "ad-net.bin",
  "ad-reader.bin",
] as const satisfies readonly TeachingName[]

/** A file bigger than this is never fetched; the Mac keeps them under 4.5 MB. */
export const MAX_TEACHING_BYTES = 5_000_000

/** The same for the two big ones; the Mac keeps each under 36 MB. */
export const MAX_BIG_BYTES = 40_000_000

/** The teaching files run at most this often (milliseconds). */
export const TEACHING_EVERY_MS = 10 * 60 * 1000

/** The same while the Mac marks nothing any more (`macIsSilent` in macExchange.ts). */
export const SILENT_EVERY_MS = 12 * 60 * 60 * 1000

export type TeachingListed = { sha256: string; bytes: number }
export type TeachingList = Partial<Record<TeachingName, TeachingListed>>

/** Whether a teaching file is handed over as a file. */
export function isBig(name: TeachingName): boolean {
  return BIG_FILES.some((big) => big === name)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * The Mac's list of files, or null when it is not exactly what the phone knows: version 1 and
 * `files` an object of `{sha256, bytes}`. Null means nothing to do. Names the phone does not
 * know are left out.
 */
export function parseTeachingList(text: string): TeachingList | null {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(value) || value["version"] !== 1) return null
  const files = value["files"]
  if (!isRecord(files)) return null
  const list: TeachingList = {}
  for (const [name, entry] of Object.entries(files)) {
    if (!isRecord(entry)) return null
    const { sha256, bytes } = entry
    if (typeof sha256 !== "string" || sha256 === "") return null
    if (typeof bytes !== "number" || !Number.isInteger(bytes) || bytes < 0)
      return null
    const known = TEACHING_NAMES.find((candidate) => candidate === name)
    if (known) list[known] = { sha256, bytes }
  }
  return list
}

/** The files the phone refused in this launch, by name: the checksum asked for, and when (ms). */
export type Refusals = Record<string, { sha256: string; at: number }>

/**
 * How long a refused file is left alone. iCloud can bring the Mac's new list before the new file
 * that it names, and the old file, which is still there, is refused then.
 */
export const REFUSED_REST_MS = 10 * 60_000

/** The checksums of the files refused so short a time before `now` that they are left alone. */
export function stillRefused(
  refused: Readonly<Refusals>,
  now: number,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(refused)
      .filter(([, { at }]) => now - at < REFUSED_REST_MS)
      .map(([name, { sha256 }]) => [name, sha256]),
  )
}

/**
 * The files to fetch: the listed ones whose SHA-256 is not the installed one and whose size is
 * not over the limit. `installed` maps a name to the checksum of the file the phone has.
 * `refused` maps a name to the checksum of a file the phone has just refused (`stillRefused`); the
 * same file is not fetched again.
 */
export function filesToFetch(
  list: TeachingList,
  installed: Readonly<Record<string, string>>,
  refused: Readonly<Record<string, string>> = {},
): TeachingName[] {
  return TEACHING_NAMES.filter((name) => {
    const listed = list[name]
    const most = isBig(name) ? MAX_BIG_BYTES : MAX_TEACHING_BYTES
    if (!listed || listed.bytes > most) return false
    const sha = listed.sha256.toLowerCase()
    if (refused[name]?.toLowerCase() === sha) return false
    return installed[name]?.toLowerCase() !== sha
  })
}

/**
 * The table of feed key to show id for the shows with a feed. A show that moved to a new feed
 * is also known under the address the Apple export has for it (matched by title, as
 * `withLibraryFeeds` does), so the Mac's habits and ad library for the newer address still
 * reach it.
 */
export function showTable(
  shows: readonly { id: string; feedUrl: string; title?: string }[],
  apple: AppleExport | null = null,
): Record<string, string> {
  const table: Record<string, string> = {}
  const own = feedShows(shows)
  for (const show of own) {
    const key = feedKey(show.feedUrl)
    if (key !== "" && !(key in table)) table[key] = show.id
  }
  const byTitle = new Map<string, string>()
  for (const show of own) {
    const title = (show.title ?? "").trim().toLowerCase()
    if (title !== "" && !byTitle.has(title)) byTitle.set(title, show.id)
  }
  for (const item of apple?.shows ?? []) {
    const id = byTitle.get((item.title ?? "").trim().toLowerCase())
    const key = feedKey(item.feed)
    if (id !== undefined && key !== "" && !(key in table)) table[key] = id
  }
  return table
}

/** The table as JSON text, keys in order, so a table that did not change reads the same. */
export function showTableText(
  shows: readonly { id: string; feedUrl: string; title?: string }[],
  apple: AppleExport | null = null,
): string {
  const table = showTable(shows, apple)
  const sorted: Record<string, string> = {}
  for (const key of Object.keys(table).sort()) sorted[key] = table[key] ?? ""
  return JSON.stringify(sorted)
}

/** Whether a run may start: the first one, or ten minutes since the last (or the clock moved back). */
export function dueForTeaching(
  last: number | null,
  now: number,
  silent = false,
): boolean {
  const every = silent ? SILENT_EVERY_MS : TEACHING_EVERY_MS
  return last === null || now < last || now - last >= every
}

/** At Play the exchange runs at most this often (milliseconds). */
export const PLAY_EVERY_MS = 60 * 1000

/**
 * Whether a Play may start a run: the first one, or a minute since the last (or the clock moved
 * back). While the Mac is silent there is nothing to fetch, so Play is left alone.
 */
export function dueForPlay(
  last: number | null,
  now: number,
  silent = false,
): boolean {
  if (silent) return false
  return last === null || now < last || now - last >= PLAY_EVERY_MS
}

/** The table of episodes is looked at again at most this often (milliseconds). */
export const AHEAD_EVERY_MS = 60 * 1000

/** Whether the table of episodes may be looked at again: the first time, or a minute since. */
export function dueForAhead(last: number | null, now: number): boolean {
  return last === null || now < last || now - last >= AHEAD_EVERY_MS
}

/** What the table of episodes needs of one episode of the library (see `StoredEpisode`). */
export type AheadEpisode = {
  id: string
  guid: string
  title: string
  played: boolean
  archived: boolean
}

/** The newest episodes of each show that the Mac's marks may be for (it marks 8 a night). */
export const AHEAD_PER_SHOW = 12

/** The most episodes in the table; the phone keeps at most 500 (`AheadEpisodes.most`). */
export const AHEAD_MOST = 400

/**
 * The table that tells the native side which episode is which of the Mac's marks, as JSON text
 * (`{"<episode id>": {"feed", "guid", "title"}}`, keys in order, so a table that did not change
 * reads the same): the newest unplayed, unarchived episodes of each show with a feed. The marks
 * name an episode by its guid, or by its feed and title when it has no guid, and the native side
 * knows an episode only by its id. `episodes` are by show id, newest first.
 *
 * `queue` is the episodes of the phone's list for the Mac (`Podcasts/phone-queue.json`, by feed
 * and guid). The Mac marks only those, and an Up Next episode may be older than the newest few of
 * its show, so they are always in the table, played or not, and they go in first so a full table
 * never drops one.
 */
export function aheadEpisodesText(
  shows: readonly { id: string; feedUrl: string }[],
  episodes: Readonly<Record<string, readonly AheadEpisode[]>>,
  queue: readonly { feed: string; guid: string }[] = [],
): string {
  const table: Record<string, { feed: string; guid: string; title: string }> =
    {}
  const own = feedShows(shows)
  const add = (feed: string, episode: AheadEpisode) => {
    table[episode.id] = { feed, guid: episode.guid, title: episode.title }
  }
  const listed = new Set(queue.map((one) => `${one.feed}\n${one.guid}`))
  for (const show of own) {
    for (const episode of episodes[show.id] ?? []) {
      if (listed.has(`${show.feedUrl}\n${episode.guid}`))
        add(show.feedUrl, episode)
    }
  }
  for (const show of own) {
    const next = (episodes[show.id] ?? [])
      .filter((episode) => !episode.played && !episode.archived)
      .slice(0, AHEAD_PER_SHOW)
    for (const episode of next) {
      if (Object.keys(table).length >= AHEAD_MOST) break
      add(show.feedUrl, episode)
    }
  }
  const sorted: typeof table = {}
  for (const id of Object.keys(table).sort()) {
    const facts = table[id]
    if (facts) sorted[id] = facts
  }
  return JSON.stringify(sorted)
}

/** What the phone says about the small model it has. */
export type TeachingModel = {
  /** When the Mac trained it: as the file wrote it (text or milliseconds). */
  writtenAt: string | number | null
  episodes: number
  /** How often it was right when it said ad, on episodes it never saw (0 to 1). */
  precision: number | null
  recall: number | null
}

/** What the phone has of the Mac's teaching (`getTeachingState` in the native module). */
export type TeachingState = {
  /** The checksum of each installed file, by name. */
  installed: Record<string, string>
  model: TeachingModel | null
  /** How many known ads, shows with habits and ad sounds. */
  library: number
  habits: number
  sounds: number
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0
}

/** How many entries the native side reports: a number, or a list or table it sent whole. */
function entries(value: unknown): number {
  if (Array.isArray(value)) return value.length
  if (isRecord(value)) return Object.keys(value).length
  return count(value)
}

function fraction(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

/** Reads the native state; whatever it cannot read counts as nothing installed. */
export function parseTeachingState(text: string | null): TeachingState {
  const empty: TeachingState = {
    installed: {},
    model: null,
    library: 0,
    habits: 0,
    sounds: 0,
  }
  let value: unknown
  try {
    value = JSON.parse(text ?? "")
  } catch {
    return empty
  }
  if (!isRecord(value)) return empty
  const installed: Record<string, string> = {}
  if (isRecord(value["files"])) {
    for (const [name, entry] of Object.entries(value["files"])) {
      if (isRecord(entry) && typeof entry["sha256"] === "string")
        installed[name] = entry["sha256"]
    }
  }
  const model = value["model"]
  const written = isRecord(model) ? model["writtenAt"] : null
  return {
    installed,
    model:
      isRecord(model) && count(model["episodes"]) > 0
        ? {
            writtenAt:
              typeof written === "string" || typeof written === "number"
                ? written
                : null,
            episodes: count(model["episodes"]),
            precision: fraction(model["precision"]),
            recall: fraction(model["recall"]),
          }
        : null,
    library: entries(value["library"]),
    habits: entries(value["habits"]),
    sounds: entries(value["sounds"]),
  }
}
