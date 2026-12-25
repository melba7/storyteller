// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
//
// The words of every episode in the library, kept in memory so that each search only compares
// them. The index is read again only after the library changed (see changes.ts).
import { type SearchDoc, makeDoc } from "./fuzzySearch"

type Row = Record<string, unknown>

/** The search words of one row of SEARCH_INDEX_SQL. */
export function docFromRow(row: Row): SearchDoc {
  const text = (value: unknown) => (typeof value === "string" ? value : "")
  const date = row["published_at"]
  return makeDoc({
    id: text(row["id"]),
    title: text(row["title"]),
    showTitle: text(row["show_title"]),
    notes: text(row["notes"]),
    publishedAt: typeof date === "number" ? date : null,
  })
}

/** So long words are cut up at a stretch. Then fingers and pictures have their turn. */
const STRETCH_MS = 8

const turns = {
  now: () => Date.now(),
  rest: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
}

/** Cuts up the words of many episodes, in stretches: all of them take longer than a tap may wait. */
export async function cutUp<T>(
  episodes: readonly T[],
  cut: (episode: T) => SearchDoc,
  { now, rest } = turns,
): Promise<SearchDoc[]> {
  const docs: SearchDoc[] = []
  let since = now()
  for (const episode of episodes) {
    docs.push(cut(episode))
    if (now() - since < STRETCH_MS) continue
    await rest()
    since = now()
  }
  return docs
}

/**
 * An index that reads its rows with `load` the first time, and again whenever `version()`
 * (the library's change count) is not the one it was built for. A failed read is not kept.
 */
export function createSearchIndex(
  load: () => Promise<Row[]>,
  version: () => number,
  by = turns,
): { docs: () => Promise<SearchDoc[]> } {
  let built: { version: number; docs: Promise<SearchDoc[]> } | null = null
  return {
    docs() {
      const now = version()
      if (!built || built.version !== now) {
        const docs = load().then((rows) => cutUp(rows, docFromRow, by))
        const entry = { version: now, docs }
        built = entry
        docs.catch(() => {
          if (built === entry) built = null
        })
      }
      return built.docs
    },
  }
}
