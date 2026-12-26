// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
//
// The words of every episode in the library, kept in memory so that each search only compares
// them. The index is read again only after the library changed (see changes.ts).
import { type SearchDoc, makeDoc, noteWords } from "./fuzzySearch"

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

/** Does `each` for all of them, in stretches: a whole library takes longer than a tap may wait. */
async function inStretches<T>(
  all: readonly T[],
  each: (one: T, at: number) => void,
  { now, rest }: typeof turns,
): Promise<void> {
  let since = now()
  for (const [at, one] of all.entries()) {
    each(one, at)
    if (now() - since < STRETCH_MS) continue
    await rest()
    since = now()
  }
}

/** Cuts up the words of many episodes without holding up the screen. */
export async function cutUp<T>(
  episodes: readonly T[],
  cut: (episode: T) => SearchDoc,
): Promise<SearchDoc[]> {
  const docs: SearchDoc[] = []
  await inStretches(episodes, (episode) => docs.push(cut(episode)), turns)
  return docs
}

type Built = {
  version: number
  titles: Promise<SearchDoc[]>
  docs: Promise<SearchDoc[]>
  whole: boolean
}

/**
 * An index that reads its rows with `load` the first time, and again whenever `version()`
 * (the library's change count) is not the one it was built for. A failed read is not kept.
 *
 * The titles and the shows' names of all episodes are cut up first, a tenth of a second's work, and
 * `titles` has them. The notes, some seconds for a big library, are added to the same docs after
 * that, and `docs` waits for them. `whole` says whether they are all in.
 */
export function createSearchIndex(
  load: () => Promise<Row[]>,
  version: () => number,
  by = turns,
) {
  let built: Built | null = null

  function build(now: number): Built {
    const rows = load()
    const titles = rows.then(async (all) => {
      const docs: SearchDoc[] = []
      await inStretches(
        all,
        (row) => docs.push(docFromRow({ ...row, notes: "" })),
        by,
      )
      return docs
    })
    const docs = Promise.all([rows, titles]).then(async ([all, made]) => {
      await inStretches(
        all,
        ({ notes }, at) => {
          if (typeof notes === "string") made[at]!.notes = noteWords(notes)
        },
        by,
      )
      entry.whole = true
      return made
    })
    const entry: Built = { version: now, titles, docs, whole: false }
    docs.catch(() => {
      if (built === entry) built = null
    })
    return entry
  }

  function latest(): Built {
    const now = version()
    if (built?.version !== now) built = build(now)
    return built
  }

  return {
    titles: () => latest().titles,
    docs: () => latest().docs,
    whole: () => built?.version === version() && built.whole,
  }
}
