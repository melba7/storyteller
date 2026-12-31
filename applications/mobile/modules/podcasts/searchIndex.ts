// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
//
// Makes the index of a search (wordIndex.ts) without holding up the screen: of the whole library,
// where it is made again only after a word in it changed (see changes.ts), and of one show.
import { type WordIndex, addEpisode, addNotes, emptyIndex } from "./wordIndex"

type Row = Record<string, unknown>

/** The two reads of the library's file (search.ts). `place` is where an episode stands in it. */
export interface SearchReads {
  /** All episodes, without their notes. */
  titles(): Promise<Row[]>
  /** The notes of the next episodes after this place, none once all were read. */
  notes(after: number): Promise<Row[]>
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
  each: (one: T) => void,
  { now, rest }: typeof turns,
): Promise<void> {
  let since = now()
  for (const one of all) {
    each(one)
    if (now() - since < STRETCH_MS) continue
    await rest()
    since = now()
  }
}

/**
 * The index of a show's episodes, for its page. The show's name is left out: every episode on the
 * page shares it, so it would match them all.
 */
export async function showIndex(
  episodes: readonly { id: string; title: string; notes: string | null }[],
): Promise<WordIndex> {
  const index = emptyIndex()
  await inStretches(
    episodes,
    ({ id, title, notes }) => {
      addNotes(
        index,
        addEpisode(index, { id, title, showTitle: "" }),
        notes ?? "",
      )
    },
    turns,
  )
  return index
}

type Built = {
  version: number
  titles: Promise<WordIndex>
  all: Promise<WordIndex>
  whole: boolean
}

const text = (value: unknown) => (typeof value === "string" ? value : "")

/**
 * An index that is read the first time it is asked for, and again whenever `version()` (the count of
 * changed words) is not the one it was read for. A failed read is not kept.
 *
 * The titles and the shows' names of all episodes come first, a tenth of a second's work, and
 * `titles` has them. The notes, some seconds for a big library, are added to the same index after
 * that, a few hundred episodes at a time, and `all` waits for them. `whole` says whether they are in.
 */
export function createSearchIndex(
  read: SearchReads,
  version: () => number,
  by = turns,
) {
  let built: Built | null = null

  function build(now: number): Built {
    const index = emptyIndex()
    const numbers = new Map<unknown, number>()

    async function readTitles() {
      await inStretches(
        await read.titles(),
        (row) => {
          const episode = {
            id: text(row["id"]),
            title: text(row["title"]),
            showTitle: text(row["show_title"]),
          }
          numbers.set(row["place"], addEpisode(index, episode))
        },
        by,
      )
      return index
    }

    async function readNotes(): Promise<WordIndex> {
      for (let after = 0; ;) {
        const rows = await read.notes(after)
        // A word changed meanwhile, so these are old. Who waits for them gets the newer ones.
        if (version() !== now) return latest().all
        if (rows.length === 0) break
        await inStretches(
          rows,
          (row) => {
            const episode = numbers.get(row["place"])
            if (episode === undefined) return
            addNotes(index, episode, text(row["notes"]))
          },
          by,
        )
        after = Number(rows[rows.length - 1]!["place"])
      }
      entry.whole = true
      return index
    }

    const titles = readTitles()
    const all = titles.then(readNotes)
    const entry: Built = { version: now, titles, all, whole: false }
    all.catch(() => {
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
    all: () => latest().all,
    whole: () => built?.version === version() && built.whole,
  }
}
