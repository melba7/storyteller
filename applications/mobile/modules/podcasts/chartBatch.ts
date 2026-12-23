// LOFI-FORK: the podcasts section's charts, loaded in groups (see FORK.md).
//
// Apple's lookup service allows about 20 calls a minute, so many lists are loaded three at
// a time: the three chart feeds together, then one lookup call for all their ids. A kept
// list is reported first, even an old one, so a page can draw yesterday's chart at once.
import {
  CACHE_MS,
  type ChartDeps,
  type ChartEntry,
  type ChartShow,
  TOP_CHART,
  chartsInFlight as inFlight,
  genreUrl,
  getJson,
  joinFeeds,
  keptNow,
  lookupUrl,
  parseCategoryChart,
  parseLookup,
  parseSavedChart,
  parseTopChart,
  rememberChart,
  sameEntries,
  topUrl,
} from "./charts"
import {
  EPISODES_CHART,
  type EpisodesState,
  heldEpisodesState,
  keptEpisodesNow,
} from "./topEpisodes"

/** How many lists are fetched together. 3 lists of 50 make 150 ids, under Apple's 200. */
export const GROUP_SIZE = 3

/** What `onList` hears about one list. */
export type ChartListUpdate =
  | { status: "kept"; shows: ChartShow[]; fresh: boolean }
  | { status: "loaded"; shows: ChartShow[] }
  /** The fetch failed; `shows` is the old kept copy, or null when nothing is kept. */
  | { status: "failed"; shows: ChartShow[] | null }

export type OnList = (id: string, update: ChartListUpdate) => void

/** The kept copy of one list and whether it is under a day old, or null when none is kept. */
export async function keptChart(
  id: string,
  deps: ChartDeps,
): Promise<{ shows: ChartShow[]; fresh: boolean } | null> {
  const now = deps.now ?? Date.now
  const kept = await deps.cacheGet(`chart:${id}`).catch(() => null)
  if (!kept) return null
  const shows = parseSavedChart(kept.value)
  if (!shows) return null
  rememberChart(id, shows)
  return { shows, fresh: now() - kept.savedAt < CACHE_MS }
}

type Settled = ChartListUpdate & { status: "loaded" | "failed" }

type Pending = {
  id: string
  old: ChartShow[] | null
  entries?: ChartEntry[]
}

async function fetchEntries(
  id: string,
  deps: ChartDeps,
): Promise<ChartEntry[]> {
  const fetchFn = deps.fetchFn ?? fetch
  if (id === TOP_CHART) return parseTopChart(await getJson(topUrl(), fetchFn))
  return parseCategoryChart(await getJson(genreUrl(id), fetchFn))
}

/** Fetches one group: the feeds together, then a single lookup, then saves each list. */
async function loadGroup(
  group: Pending[],
  deps: ChartDeps,
): Promise<Map<string, Settled>> {
  const results = new Map<string, Settled>()
  const failed = (p: Pending): Settled => ({ status: "failed", shows: p.old })

  await Promise.all(
    group.map(async (p) => {
      try {
        p.entries = await fetchEntries(p.id, deps)
      } catch {
        results.set(p.id, failed(p))
      }
    }),
  )

  const live = group.filter(
    (p) => p.entries !== undefined && !results.has(p.id),
  )
  // Links already known from the kept copy don't need the lookup.
  const known = new Map<string, string>()
  const unknown = new Set<string>()
  for (const p of live) {
    const own = new Map((p.old ?? []).map((s) => [s.appleId, s.feedUrl]))
    for (const entry of p.entries ?? []) {
      const feed = own.get(entry.appleId)
      if (feed) known.set(entry.appleId, feed)
      else unknown.add(entry.appleId)
    }
  }

  let feeds = known
  if (unknown.size > 0) {
    try {
      const fetchFn = deps.fetchFn ?? fetch
      const found = parseLookup(await getJson(lookupUrl([...unknown]), fetchFn))
      feeds = new Map([...known, ...found])
    } catch {
      for (const p of live) results.set(p.id, failed(p))
      return results
    }
  }

  for (const p of live) {
    const shows = joinFeeds(p.entries ?? [], feeds)
    if (shows.length > 0) {
      await deps
        .cachePut(`chart:${p.id}`, JSON.stringify(shows))
        .catch(() => {})
    }
    // An empty answer must not replace the kept list a waiting page would draw.
    results.set(
      p.id,
      shows.length > 0 || !p.old ? { status: "loaded", shows } : failed(p),
    )
  }
  return results
}

/**
 * Loads many lists. First every kept list is reported at once (fresh or not). Then the
 * missing and old ones are fetched in groups of three; each reports "loaded" or "failed"
 * as its group ends. One failing list never stops the others. Resolves when all are done.
 */
export async function loadChartGroups(
  ids: string[],
  deps: ChartDeps,
  report: OnList,
): Promise<void> {
  // What a page is told is also held for the next page that starts from `keptNow`.
  const onList: OnList = (id, update) => {
    if (update.shows) rememberChart(id, update.shows)
    report(id, update)
  }
  const unique = [...new Set(ids)]
  const kept = await Promise.all(unique.map((id) => keptChart(id, deps)))

  const stale: Pending[] = []
  unique.forEach((id, i) => {
    const copy = kept[i] ?? null
    if (copy) onList(id, { status: "kept", ...copy })
    if (!copy?.fresh) stale.push({ id, old: copy?.shows ?? null })
  })

  // Claim the lists nobody is fetching, all at once, so a second caller sees them.
  const resolvers = new Map<string, (settled: Settled) => void>()
  const waiting: Promise<void>[] = []
  const own: Pending[] = []
  for (const p of stale) {
    const existing = inFlight.get(p.id)
    if (existing) {
      waiting.push(existing.then((settled) => onList(p.id, settled)))
      continue
    }
    inFlight.set(
      p.id,
      new Promise<Settled>((resolve) => resolvers.set(p.id, resolve)),
    )
    own.push(p)
  }

  for (let i = 0; i < own.length; i += GROUP_SIZE) {
    const group = own.slice(i, i + GROUP_SIZE)
    let results: Map<string, Settled>
    try {
      results = await loadGroup(group, deps)
    } catch {
      results = new Map()
    }
    for (const p of group) {
      const settled = results.get(p.id) ?? { status: "failed", shows: p.old }
      inFlight.delete(p.id)
      resolvers.get(p.id)?.(settled)
      onList(p.id, settled)
    }
  }
  await Promise.all(waiting)
}

/** What a page knows about one list: loading, ready to draw, or missing (draw nothing). */
export type ListState =
  | { status: "loading" }
  | { status: "ready"; shows: ChartShow[] }
  | { status: "missing" }

/**
 * Folds one report from `loadChartGroups` into a list's state. Shows already on screen are
 * never taken away: a failure keeps them, and so does an empty answer. A list with nothing
 * to draw after a failure or an empty answer is missing.
 */
export function applyListEvent(
  state: ListState,
  event: ChartListUpdate,
): ListState {
  const shows = event.shows
  if (shows && shows.length > 0) {
    // The same shows give the same object, so nothing draws again.
    return state.status === "ready" && sameEntries(state.shows, shows)
      ? state
      : { status: "ready", shows }
  }
  return state.status === "loading" ? { status: "missing" } : state
}

/** `before` with one list's state changed by `apply`; `before` itself when it stays the same. */
export function withList<T>(
  before: Record<string, T>,
  id: string,
  apply: (old: T | { status: "loading" }) => T,
): Record<string, T> {
  const next = apply(before[id] ?? { status: "loading" })
  return next === before[id] ? before : { ...before, [id]: next }
}

// When each list's kept copy was saved, as far as this run has read or written it.
const savedAt = new Map<string, number>()

/** `deps` that also notes when each kept copy was saved, for `listsToRead`. */
export function noteSaves(deps: ChartDeps): ChartDeps {
  return {
    ...deps,
    cacheGet: async (key) => {
      const kept = await deps.cacheGet(key)
      if (kept) savedAt.set(key, kept.savedAt)
      return kept
    },
    cachePut: async (key, value) => {
      await deps.cachePut(key, value)
      savedAt.set(key, (deps.now ?? Date.now)())
    },
  }
}

/**
 * The lists a quiet retry has to read: all but those that are ready, under a day old, and
 * showing what this run holds now (another page may have got newer shows).
 */
export function listsToRead(
  states: Record<string, ListState | EpisodesState>,
  ids: readonly string[],
  now: number = Date.now(),
): string[] {
  return ids.filter((id) => {
    const state = states[id]
    if (state?.status !== "ready") return true
    const saved = savedAt.get(`chart:${id}`)
    if (saved === undefined || now - saved >= CACHE_MS) return true
    if ("episodes" in state) {
      const held = keptEpisodesNow()
      return !held || !sameEntries(state.episodes, held)
    }
    const held = keptNow(id)
    return !held || !sameEntries(state.shows, held)
  })
}

/** A list's state from the shows this run already holds for it, or null when it holds none. */
export function heldListState(id: string): ListState | null {
  const shows = keptNow(id)
  return shows ? { status: "ready", shows } : null
}

/**
 * What a page starts with before any answer: each list that is held is ready to draw, the
 * others are not in the map (they read as loading).
 */
export function initialListStates(
  ids: readonly string[],
): Record<string, ListState | EpisodesState> {
  const states: Record<string, ListState | EpisodesState> = {}
  for (const id of ids) {
    const held = id === EPISODES_CHART ? heldEpisodesState() : heldListState(id)
    if (held) states[id] = held
  }
  return states
}

/**
 * The states a page starts a round of loading from. A new list is loading. A list that was
 * missing shows its skeleton again only when `skeletons` is set (the first load and pull to
 * refresh); on a retry from regaining focus it stays missing until an answer arrives, so a
 * page that is offline does not flicker each time it is returned to.
 */
export function startListStates<T extends { status: string }>(
  before: Record<string, T | ListState>,
  ids: readonly string[],
  skeletons: boolean,
): Record<string, T | ListState> {
  const next: Record<string, T | ListState> = {}
  for (const id of ids) {
    const old = before[id]
    next[id] =
      !old || (skeletons && old.status === "missing")
        ? (heldListState(id) ?? { status: "loading" })
        : old
  }
  const unchanged =
    Object.keys(before).length === Object.keys(next).length &&
    Object.keys(next).every((id) => next[id] === before[id])
  return unchanged ? before : next
}

/** What `useChart` holds for one chart. */
export type ChartLoad<T> = {
  chart: string
  data: T | undefined
  loading: boolean
  error: string | null
}

/**
 * The state a round of loading one chart starts from. Another chart starts empty and loading.
 * The same chart keeps what is on screen: its copy, or its error. A round that is not quiet
 * (the first, a button, pull to refresh) clears the error and shows the spinner when there is
 * no copy. A quiet one (the screen was returned to) leaves an error on screen until an answer
 * arrives, so an offline page does not turn into a spinner each time it is returned to.
 */
export function startChartLoad<T>(
  before: ChartLoad<T>,
  chart: string,
  quiet: boolean,
): ChartLoad<T> {
  if (before.chart !== chart)
    return { chart, data: undefined, loading: true, error: null }
  if (quiet && !before.data && before.error) return before
  return { ...before, loading: !before.data, error: null }
}
