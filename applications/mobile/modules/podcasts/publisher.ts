// LOFI-FORK: the podcasts section's publisher page (see docs/POLISH-DESIGN.md, FORK.md).
//
// Every show of one publisher, from Apple's free directory: a search by the maker's name. The answer
// is kept for a day, like the charts, and an old one is better than none.
import { findShowByFeed } from "./applePodcasts"
import { CACHE_MS, type ChartDeps } from "./charts"
import {
  type DirectoryShow,
  directoryJson,
  parseDirectoryResults,
} from "./directory"

/** Apple gives no more than this many at once. */
const MOST = 200

export const publisherUrl = (name: string) =>
  `https://itunes.apple.com/search?media=podcast&entity=podcast&attribute=artistTerm&limit=${MOST}&term=${encodeURIComponent(name)}`

export interface Publisher {
  shows: DirectoryShow[]
  /** There are more than Apple tells at once. */
  more: boolean
}

/** A name without what one feed writes and another leaves out: capitals, accents, "The", dots. */
export function foldName(name: string): string {
  return name
    .normalize("NFD")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/^\s*the\s+/, "")
    .replace(/\s+/g, "")
}

/**
 * The shows that `name` makes, out of all that Apple found for its words. A search for "NPR" also
 * finds the shows of "NPR Fans". Where no maker has just this name, the ones whose name holds it
 * are meant ("Wondery" for "Wondery | Audible").
 */
export function showsOf(name: string, found: DirectoryShow[]): DirectoryShow[] {
  const wanted = foldName(name)
  if (wanted === "") return []
  const own = found.filter(({ author }) => foldName(author) === wanted)
  if (own.length > 0) return own
  return found.filter(({ author }) => {
    const maker = foldName(author)
    // Three letters stand in many a longer name.
    return (
      maker.includes(wanted) || (maker.length > 3 && wanted.includes(maker))
    )
  })
}

function readSaved(value: string): Publisher | null {
  try {
    const saved = JSON.parse(value) as Partial<Publisher> | null
    return saved && Array.isArray(saved.shows)
      ? { shows: saved.shows, more: saved.more === true }
      : null
  } catch {
    return null
  }
}

/** What this run holds already, so a page that is opened again has its shows on the first frame. */
const held = new Map<string, Publisher>()

export function heldPublisher(name: string): Publisher | null {
  return held.get(foldName(name)) ?? null
}

/** For tests: forget what is held. */
export function forgetPublishers(): void {
  held.clear()
}

const cacheKey = (name: string) => `publisher:${foldName(name)}`

/** The kept answer, of any age, or null. */
async function kept(name: string, deps: ChartDeps) {
  const row = await deps.cacheGet(cacheKey(name)).catch(() => null)
  const publisher = row ? readSaved(row.value) : null
  return row && publisher ? { publisher, savedAt: row.savedAt } : null
}

/**
 * The publisher's shows. `early` is told an old answer while a new one is on its way. An answer with
 * no shows is not kept, and a failed request gives back the old answer when there is one.
 */
export async function loadPublisher(
  name: string,
  deps: ChartDeps,
  early: (publisher: Publisher) => void = () => {},
): Promise<Publisher> {
  const now = deps.now ?? Date.now
  const old = await kept(name, deps)
  const hold = (publisher: Publisher) => {
    held.set(foldName(name), publisher)
    return publisher
  }
  if (old && now() - old.savedAt < CACHE_MS) return hold(old.publisher)
  if (old) early(hold(old.publisher))
  try {
    const found = parseDirectoryResults(
      await directoryJson(publisherUrl(name), deps.fetchFn ?? fetch),
    )
    const publisher = {
      shows: showsOf(name, found),
      more: found.length >= MOST,
    }
    if (publisher.shows.length === 0) return old?.publisher ?? publisher
    await deps
      .cachePut(cacheKey(name), JSON.stringify(publisher))
      .catch(() => {})
    return hold(publisher)
  } catch (cause) {
    if (old) return old.publisher
    throw cause
  }
}

/** The publisher's shows on the page: first the followed ones, then all others. */
export function sortPublisher<
  T extends { id: string; feedUrl: string; author: string | null },
>(name: string, followed: readonly T[], shows: readonly DirectoryShow[]) {
  const wanted = foldName(name)
  const others: DirectoryShow[] = []
  const theirs = new Set<string>()
  for (const show of shows) {
    const own = findShowByFeed(followed, show.feedUrl)
    if (own) theirs.add(own.id)
    else others.push(show)
  }
  return {
    mine: followed.filter(
      (show) => theirs.has(show.id) || foldName(show.author ?? "") === wanted,
    ),
    others,
  }
}

/** The line under the name, such as "14 shows". Empty while none are known. */
export function showCount(count: number, more: boolean): string {
  if (count === 0) return ""
  return `${count}${more ? "+" : ""} ${count === 1 ? "show" : "shows"}`
}
