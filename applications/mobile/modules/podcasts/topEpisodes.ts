// LOFI-FORK: the podcasts section's top episodes chart (see FORK.md).
//
// Apple's episode chart names each episode by its own id and the address of its page, which
// ends in the show's id. Apple's lookup knows no episode ids, so the show ids go to the usual
// lookup in one call, and each episode gets its show's feed link. The same call asks for each
// show's latest episodes, which carry the date, the length, the feed's guid and the audio
// address of the chart's episodes; an episode the lookup does not list keeps only its title,
// and its row opens the show's preview, which finds it by that title.
import {
  CACHE_MS,
  CHART_COUNTRY,
  type ChartDeps,
  getJson,
  lookupUrl,
  sameEntries,
} from "./charts"

/** The chart's key in a page's list of lists. */
export const EPISODES_CHART = "top-episodes"

/**
 * The saved chart's key in the cache table. A new name since the rows show the date and the
 * length, so a copy saved without them is not drawn for a day.
 */
export const EPISODES_CACHE_KEY = "chart:top-episodes-2"

/**
 * How many of each show's latest episodes the lookup lists. A chart episode is days old, and
 * even a daily show's is among its last eight; more would only make the answer larger.
 */
export const EPISODES_PER_SHOW = 8

/** How many episodes the shelf keeps (ten pages of three). */
export const EPISODE_COUNT = 30

/** Apple's episode chart (the address with "episode" in the singular answers 404). */
export const episodesUrl = () =>
  `https://rss.marketingtools.apple.com/api/v2/${CHART_COUNTRY}/podcasts/top/50/podcast-episodes.json`

/** The lookup's address for the shows and their latest episodes. */
export const episodesLookupUrl = (showIds: string[]) =>
  `${lookupUrl(showIds)}&entity=podcastEpisode&limit=${EPISODES_PER_SHOW}`

/** A chart episode before its feed link is known. `showName` is the publisher until joined. */
export type EpisodeEntry = {
  episodeId: string
  title: string
  showId: string
  showName: string
  imageUrl: string | null
  /** Marked explicit by Apple. Optional, as a list saved before it was read lacks it. */
  explicit?: boolean
}

/** What the lookup knows of one episode. Each value is null when Apple leaves it out. */
export type EpisodeDetails = {
  /** Milliseconds since 1970. */
  publishedAt: number | null
  durationSeconds: number | null
  /** The feed's own id for the episode. */
  guid: string | null
  audioUrl: string | null
  explicit: boolean
}

/** A chart episode that can open its show's preview, with what the lookup knew of it. */
export type ChartEpisode = EpisodeEntry & {
  feedUrl: string
  publishedAt?: number | null
  durationSeconds?: number | null
  guid?: string | null
  audioUrl?: string | null
}

/** What the lookup knows of a show. */
export type ShowInfo = {
  feedUrl: string
  name: string
  imageUrl: string | null
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function text(value: unknown): string {
  if (typeof value === "number") return String(value)
  return typeof value === "string" ? value.trim() : ""
}

/** The chart in rank order. Entries with no id, title or show id in their address are skipped. */
export function parseTopEpisodes(json: unknown): EpisodeEntry[] {
  const results = record(record(json)?.["feed"])?.["results"]
  if (!Array.isArray(results)) return []
  const seen = new Set<string>()
  const entries: EpisodeEntry[] = []
  for (const result of results as unknown[]) {
    const fields = record(result)
    if (!fields) continue
    const episodeId = text(fields["id"])
    const title = text(fields["name"])
    const showId = /\/id(\d+)(?:[?#]|$)/.exec(text(fields["url"]))?.[1] ?? ""
    if (episodeId === "" || title === "" || showId === "") continue
    if (seen.has(episodeId)) continue
    seen.add(episodeId)
    entries.push({
      episodeId,
      title,
      showId,
      showName: text(fields["artistName"]),
      imageUrl: text(fields["artworkUrl100"]) || null,
      // Apple's chart spells it "Explict".
      explicit: /^explic/i.test(text(fields["contentAdvisoryRating"])),
    })
  }
  return entries
}

function isEpisode(fields: Record<string, unknown>): boolean {
  return (
    fields["wrapperType"] === "podcastEpisode" ||
    fields["kind"] === "podcast-episode"
  )
}

/** The lookup as show id to what it knows. Shows without a feed link are left out. */
export function parseShowLookup(json: unknown): Map<string, ShowInfo> {
  const shows = new Map<string, ShowInfo>()
  const results = record(json)?.["results"]
  if (!Array.isArray(results)) return shows
  for (const result of results as unknown[]) {
    const fields = record(result)
    // An episode carries its show's id and feed too, but its own picture.
    if (!fields || isEpisode(fields)) continue
    const id = text(fields["collectionId"] ?? fields["trackId"])
    const feedUrl = text(fields["feedUrl"])
    if (id === "" || feedUrl === "") continue
    shows.set(id, {
      feedUrl,
      name: text(fields["collectionName"]),
      imageUrl: text(fields["artworkUrl600"]) || null,
    })
  }
  return shows
}

/** The lookup's episodes as Apple's episode id to what it knows of each. */
export function parseEpisodeDetails(
  json: unknown,
): Map<string, EpisodeDetails> {
  const details = new Map<string, EpisodeDetails>()
  const results = record(json)?.["results"]
  if (!Array.isArray(results)) return details
  for (const result of results as unknown[]) {
    const fields = record(result)
    if (!fields || !isEpisode(fields)) continue
    const id = text(fields["trackId"])
    if (id === "") continue
    const released = Date.parse(text(fields["releaseDate"]))
    const millis = fields["trackTimeMillis"]
    details.set(id, {
      publishedAt: Number.isNaN(released) ? null : released,
      durationSeconds:
        typeof millis === "number" && Number.isFinite(millis) && millis > 0
          ? Math.round(millis / 1000)
          : null,
      guid: text(fields["episodeGuid"]) || null,
      audioUrl: text(fields["episodeUrl"]) || null,
      explicit: /^explic/i.test(text(fields["contentAdvisoryRating"])),
    })
  }
  return details
}

/**
 * The chart with each show's feed link and name, and what the lookup knew of each episode;
 * episodes of unknown shows are dropped.
 */
export function joinEpisodes(
  entries: EpisodeEntry[],
  shows: Map<string, ShowInfo>,
  details: Map<string, EpisodeDetails> = new Map(),
): ChartEpisode[] {
  const joined: ChartEpisode[] = []
  for (const entry of entries) {
    const show = shows.get(entry.showId)
    if (!show) continue
    const known = details.get(entry.episodeId)
    joined.push({
      ...entry,
      showName: show.name || entry.showName,
      imageUrl: entry.imageUrl ?? show.imageUrl,
      feedUrl: show.feedUrl,
      explicit: Boolean(entry.explicit || known?.explicit),
      publishedAt: known?.publishedAt ?? null,
      durationSeconds: known?.durationSeconds ?? null,
      guid: known?.guid ?? null,
      audioUrl: known?.audioUrl ?? null,
    })
  }
  return joined.slice(0, EPISODE_COUNT)
}

/** Reads a saved list. Anything that is not a list of whole episodes gives null. */
export function parseSavedEpisodes(value: string): ChartEpisode[] | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    return null
  }
  if (!Array.isArray(parsed)) return null
  const episodes: ChartEpisode[] = []
  for (const item of parsed as unknown[]) {
    const f = record(item)
    const episodeId = text(f?.["episodeId"])
    const title = text(f?.["title"])
    const feedUrl = text(f?.["feedUrl"])
    if (!f || episodeId === "" || title === "" || feedUrl === "") return null
    const publishedAt = f["publishedAt"]
    const durationSeconds = f["durationSeconds"]
    episodes.push({
      episodeId,
      title,
      showId: text(f["showId"]),
      showName: text(f["showName"]),
      imageUrl: text(f["imageUrl"]) || null,
      feedUrl,
      explicit: f["explicit"] === true,
      publishedAt:
        typeof publishedAt === "number" && Number.isFinite(publishedAt)
          ? publishedAt
          : null,
      durationSeconds:
        typeof durationSeconds === "number" && durationSeconds > 0
          ? durationSeconds
          : null,
      guid: text(f["guid"]) || null,
      audioUrl: text(f["audioUrl"]) || null,
    })
  }
  return episodes
}

// The last answer of the episode chart this run has read or fetched, of any age, so a page
// starts from the saved episodes instead of a skeleton. The warm-up fills it while the app
// starts (see chartWarm.ts).
let keptEpisodes: ChartEpisode[] | null = null

/** The episodes this run already holds for the chart, or null. */
export function keptEpisodesNow(): ChartEpisode[] | null {
  return keptEpisodes
}

/** Holds the chart's episodes for `keptEpisodesNow`. A list with no episodes is not held. */
export function rememberEpisodes(episodes: ChartEpisode[]): void {
  if (episodes.length > 0) keptEpisodes = episodes
}

/** For tests: forget the held chart. */
export function forgetEpisodes(): void {
  keptEpisodes = null
}

/** Reads the saved chart (never fetches) and holds it. A chart that can't be read is left to its page. */
export async function warmTopEpisodes(
  deps: Pick<ChartDeps, "cacheGet">,
): Promise<void> {
  const saved = await deps.cacheGet(EPISODES_CACHE_KEY).catch(() => null)
  const episodes = saved ? parseSavedEpisodes(saved.value) : null
  if (episodes) rememberEpisodes(episodes)
}

/** What `loadTopEpisodes` reports, as `loadChartGroups` does for the show lists. */
export type EpisodesUpdate =
  | { status: "kept"; episodes: ChartEpisode[]; fresh: boolean }
  | { status: "loaded"; episodes: ChartEpisode[] }
  | { status: "failed"; episodes: ChartEpisode[] | null }

type Settled = EpisodesUpdate & { status: "loaded" | "failed" }

// The fetch being made, so a second caller waits for it instead of fetching again.
let inFlight: Promise<Settled> | null = null

async function fetchEpisodes(
  old: ChartEpisode[] | null,
  deps: ChartDeps,
): Promise<Settled> {
  const fetchFn = deps.fetchFn ?? fetch
  try {
    const entries = parseTopEpisodes(await getJson(episodesUrl(), fetchFn))
    if (entries.length === 0) return { status: "loaded", episodes: [] }
    const ids = [...new Set(entries.map((e) => e.showId))]
    const answer = await getJson(episodesLookupUrl(ids), fetchFn)
    const episodes = joinEpisodes(
      entries,
      parseShowLookup(answer),
      parseEpisodeDetails(answer),
    )
    if (episodes.length > 0) {
      await deps
        .cachePut(EPISODES_CACHE_KEY, JSON.stringify(episodes))
        .catch(() => {})
    }
    return { status: "loaded", episodes }
  } catch {
    return { status: "failed", episodes: old }
  }
}

/**
 * Loads the episode chart: a kept copy is reported at once (fresh for a day), an old or
 * missing one is fetched (the chart, then one lookup of the show ids). A failed fetch keeps
 * the old copy. Resolves when done; it never throws.
 */
export async function loadTopEpisodes(
  deps: ChartDeps,
  onUpdate: (update: EpisodesUpdate) => void,
): Promise<void> {
  // What a page is told is also held for the next page that starts from `keptEpisodesNow`.
  const report = (update: EpisodesUpdate) => {
    if (update.episodes) rememberEpisodes(update.episodes)
    onUpdate(update)
  }
  const now = deps.now ?? Date.now
  const kept = await deps.cacheGet(EPISODES_CACHE_KEY).catch(() => null)
  const old = kept ? parseSavedEpisodes(kept.value) : null
  const fresh = !!kept && now() - kept.savedAt < CACHE_MS
  if (old) report({ status: "kept", episodes: old, fresh })
  if (old && fresh) return

  if (!inFlight) {
    const pending = fetchEpisodes(old, deps).finally(() => {
      inFlight = null
    })
    inFlight = pending
  }
  report(await inFlight)
}

/** What a page knows about the episode list. */
export type EpisodesState =
  | { status: "loading" }
  | { status: "ready"; episodes: ChartEpisode[] }
  | { status: "missing" }

/** The episode list's state from the episodes this run already holds, or null when it holds none. */
export function heldEpisodesState(): EpisodesState | null {
  return keptEpisodes ? { status: "ready", episodes: keptEpisodes } : null
}

/** Folds a report into the state; episodes already drawn are never taken away. */
export function applyEpisodesEvent(
  state: EpisodesState,
  event: EpisodesUpdate,
): EpisodesState {
  if (event.episodes && event.episodes.length > 0) {
    // The same episodes give the same object, so nothing draws again.
    return state.status === "ready" &&
      sameEntries(state.episodes, event.episodes)
      ? state
      : { status: "ready", episodes: event.episodes }
  }
  return state.status === "loading" ? { status: "missing" } : state
}
