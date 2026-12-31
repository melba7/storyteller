// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
//
// The words of many episodes, and which episodes match what was typed. Each different word is kept
// once, with the numbers of the episodes it stands in: a library has millions of words but only some
// ten thousand different ones, so what was typed is compared with these and not with every episode's
// words. That took up to half a second for each letter. No database and no phone code in here.
import { stripHtml } from "./episodeRowLook"
import { queryWords, relatedMatcher, tokens, wordMatcher } from "./fuzzySearch"

/** The different words of one field. A word's number is its place in `words` and `places`. */
interface Field {
  numbers: Map<string, number>
  words: string[]
  /** The episodes each word stands in, by their numbers, each once. */
  places: number[][]
  /** What the words typed last matched, for the next letter. */
  kept: Map<string, { of: number; found: Match[] }>
}

/** The number of a word that matches, and how well it does. */
type Match = readonly [word: number, value: number]

/**
 * An episode's number is its place in `ids` and `titles`. Of episodes that match equally well the
 * lower number comes first, so they are added in the order in which they are to be shown.
 */
export interface WordIndex {
  ids: string[]
  /** The words of each title with one space between them, to find words that follow each other. */
  titles: string[]
  title: Field
  show: Field
  notes: Field
}

const emptyField = (): Field => ({
  numbers: new Map(),
  words: [],
  places: [],
  kept: new Map(),
})

export function emptyIndex(): WordIndex {
  return {
    ids: [],
    titles: [],
    title: emptyField(),
    show: emptyField(),
    notes: emptyField(),
  }
}

function put(field: Field, words: readonly string[], episode: number): void {
  for (const word of words) {
    const number = field.numbers.get(word)
    if (number === undefined) {
      field.numbers.set(word, field.words.length)
      field.words.push(word)
      field.places.push([episode])
      continue
    }
    const places = field.places[number]!
    // All words of an episode come at once, so one that it has twice was put in last.
    if (places[places.length - 1] !== episode) places.push(episode)
  }
}

/** Adds an episode, still without its notes, and gives back its number. */
export function addEpisode(
  index: WordIndex,
  { id, title, showTitle }: { id: string; title: string; showTitle: string },
): number {
  const words = tokens(title)
  const episode = index.ids.push(id) - 1
  index.titles.push(words.join(" "))
  put(index.title, words, episode)
  put(index.show, tokens(showTitle), episode)
  return episode
}

export function addNotes(
  index: WordIndex,
  episode: number,
  notes: string,
): void {
  put(index.notes, tokens(stripHtml(notes)), episode)
}

/** More than anyone types before the first of them are of no use any more. */
const KEPT_WORDS = 32

/** The words of a field that match a typed one, or one of those that mean nearly the same. */
function matches(
  field: Field,
  word: string,
  isLast: boolean,
  related: readonly string[],
): readonly Match[] {
  const key = [word, isLast, ...related].join(" ")
  const before = field.kept.get(key)
  if (before?.of === field.words.length) return before.found
  const direct = wordMatcher(word, isLast)
  const near = relatedMatcher(related)
  const found: Match[] = []
  field.words.forEach((token, number) => {
    const value = Math.max(direct(token), related.length > 0 ? near(token) : 0)
    if (value > 0) found.push([number, value])
  })
  if (field.kept.size >= KEPT_WORDS) field.kept.clear()
  field.kept.set(key, { of: field.words.length, found })
  return found
}

const FIELDS = [
  ["title", 3],
  ["show", 2],
  ["notes", 1],
] as const

/**
 * How well each episode matches the typed words (already cut up), by its number, 0 for not at all.
 * Every word must be found; with 3 words or more one may be missing, at half the score. A word counts
 * once, where it matches best: in the title for three, in the show's name for two, in the notes for
 * one. `related[i]` are words that mean nearly the same as `query[i]`.
 */
export function scores(
  query: readonly string[],
  index: WordIndex,
  related: readonly (readonly string[])[] = [],
): Float64Array {
  const count = index.ids.length
  const total = new Float64Array(count)
  const found = new Uint8Array(count)
  const foundInTitle = new Uint8Array(count)
  const best = new Float64Array(count)
  const inTitle = new Uint8Array(count)
  query.forEach((word, i) => {
    best.fill(0)
    inTitle.fill(0)
    for (const [name, weight] of FIELDS) {
      const field = index[name]
      const isLast = i === query.length - 1
      for (const [number, value] of matches(
        field,
        word,
        isLast,
        related[i] ?? [],
      )) {
        for (const episode of field.places[number]!) {
          if (name === "title") inTitle[episode] = 1
          if (value * weight > best[episode]!) best[episode] = value * weight
        }
      }
    }
    for (let episode = 0; episode < count; episode++) {
      if (best[episode] === 0) continue
      found[episode]!++
      foundInTitle[episode]! += inTitle[episode]!
      total[episode]! += best[episode]!
    }
  })
  const enough = query.length >= 3 ? query.length - 1 : query.length
  const phrase = query.join(" ")
  for (let episode = 0; episode < count; episode++) {
    if (found[episode]! < enough) total[episode] = 0
    if (total[episode] === 0) continue
    if (found[episode]! < query.length) total[episode]! *= 0.5
    if (index.titles[episode]!.includes(phrase)) total[episode]! += 2
    if (foundInTitle[episode] === query.length) total[episode]! += 1
  }
  return total
}

/** The ids of the best matching episodes for what was typed, best first, at most `limit`. */
export function rankEpisodes(
  input: string,
  index: WordIndex,
  limit = 100,
  related: readonly (readonly string[])[] = [],
): string[] {
  const query = queryWords(input)
  if (query.length === 0) return []
  // Many episodes have the same score, so they are put together by it instead of being sorted.
  const byScore = new Map<number, string[]>()
  scores(query, index, related).forEach((score, episode) => {
    if (score === 0) return
    const tenths = Math.round(score * 10)
    const same = byScore.get(tenths)
    if (same) same.push(index.ids[episode]!)
    else byScore.set(tenths, [index.ids[episode]!])
  })
  return [...byScore]
    .sort(([a], [b]) => b - a)
    .flatMap(([, ids]) => ids)
    .slice(0, limit)
}
