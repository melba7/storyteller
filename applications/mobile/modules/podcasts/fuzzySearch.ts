// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
//
// Pure rules for finding episodes by what the listener types: lower case, no accents or
// punctuation, words in any order, a start of a word, a typo or two, the show's name, the
// notes, and words that mean nearly the same. No database and no phone code in here.
import { stripHtml } from "./episodeRowLook"

/** One episode as the search reads it: its words, already cut up once. */
export type SearchDoc = {
  id: string
  title: string[]
  show: string[]
  notes: string[]
  publishedAt: number | null
}

/** Lower case, without accents or apostrophes; other punctuation becomes a space. */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’‘`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
}

/** Every sign on a keyboard but the letters and the digits. Beyond ASCII `normalize` decides. */
const CUTS = /[^a-z0-9\u0080-\uffff]+/
const PLAIN = /^[a-z0-9]+$/

/**
 * The words of a text after normalizing it. Almost all words are plain letters, and asking for each
 * of their signs whether it is a letter in any script took a phone seconds for a whole library.
 */
export function tokens(text: string): string[] {
  const words: string[] = []
  for (const word of text.toLowerCase().replace(/['`]/g, "").split(CUTS)) {
    if (word === "") continue
    if (PLAIN.test(word)) words.push(word)
    else {
      const clean = normalize(word)
      if (clean !== "") words.push(...clean.split(" "))
    }
  }
  return words
}

/** The most typed words a search reads: a pasted paragraph would take seconds otherwise. */
export const MAX_QUERY_WORDS = 8

/** The words of what was typed that a search reads, at most `MAX_QUERY_WORDS`. */
export function queryWords(input: string): string[] {
  return tokens(input).slice(0, MAX_QUERY_WORDS)
}

/**
 * The number of edits (insert, delete, change, or swap of two neighbours) to turn `a` into
 * `b`; `max + 1` as soon as it is clear that it is more than `max`.
 */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let beforePrevious: number[] = []
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1
      let value = Math.min(
        previous[j]! + 1,
        row[j - 1]! + 1,
        previous[j - 1]! + same,
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, beforePrevious[j - 2]! + 1)
      }
      row.push(value)
      if (value < best) best = value
    }
    if (best > max) return max + 1
    beforePrevious = previous
    previous = row
  }
  return Math.min(previous[b.length]!, max + 1)
}

/** How many typos a typed word may have: none for short words, more for long ones. */
export function allowedTypos(word: string): number {
  return word.length <= 3 ? 0 : word.length <= 6 ? 1 : 2
}

/**
 * How well a typed word matches the words of a field: 1 for the same word, 0.9 for the start
 * of one (the last typed word may be any length, the others 3 letters or more), 0.6 for a word
 * with typos, 0.5 for a part inside a word (4 letters or more), 0 for no match.
 */
export function wordMatch(
  word: string,
  fieldTokens: string[],
  isLast: boolean,
): number {
  const allowed = allowedTypos(word)
  const prefixOk = isLast || word.length >= 3
  let best = 0
  for (const token of fieldTokens) {
    if (token === word) return 1
    if (best >= 0.9) continue
    if (prefixOk && token.startsWith(word)) {
      best = 0.9
    } else if (
      best < 0.6 &&
      allowed > 0 &&
      token[0] === word[0] &&
      Math.abs(token.length - word.length) <= allowed &&
      editDistance(word, token, allowed) <= allowed
    ) {
      best = 0.6
    } else if (best < 0.5 && word.length >= 4 && token.includes(word)) {
      best = 0.5
    }
  }
  return best
}

/** The different words of an episode's notes. */
export function noteWords(notes: string): string[] {
  return [...new Set(tokens(stripHtml(notes)))]
}

/** The episode's words, cut up once so that each search only compares. */
export function makeDoc(input: {
  id: string
  title: string
  showTitle: string
  notes: string
  publishedAt: number | null
}): SearchDoc {
  return {
    id: input.id,
    title: tokens(input.title),
    show: tokens(input.showTitle),
    notes: noteWords(input.notes),
    publishedAt: input.publishedAt,
  }
}

/** Related words count for less than the typed ones. */
const RELATED_WEIGHT = 0.4
const FIELD_WEIGHTS = { title: 3, show: 2, notes: 1 } as const

/** A related word counts only as the same word or the start of one. */
function relatedMatch(words: string[], fieldTokens: string[]): number {
  let best = 0
  for (const word of words) {
    for (const token of fieldTokens) {
      if (token === word) return RELATED_WEIGHT
      if (word.length >= 3 && token.startsWith(word))
        best = 0.9 * RELATED_WEIGHT
    }
  }
  return best
}

/** The best weighted match of one typed word over the title, the show and the notes. */
function bestForWord(
  word: string,
  isLast: boolean,
  related: string[],
  doc: SearchDoc,
): { score: number; inTitle: boolean } {
  let score = 0
  let inTitle = false
  for (const field of ["title", "show", "notes"] as const) {
    const direct = wordMatch(word, doc[field], isLast)
    const match = Math.max(direct, relatedMatch(related, doc[field]))
    if (field === "title" && match > 0) inTitle = true
    score = Math.max(score, match * FIELD_WEIGHTS[field])
  }
  return { score, inTitle }
}

/**
 * The score of an episode for the typed words (already tokenized), 0 for no match. Every word
 * must be found; with 3 words or more one may be missing, at half the score. `related[i]` are
 * words that mean nearly the same as `query[i]`.
 */
export function scoreDoc(
  query: string[],
  doc: SearchDoc,
  related: string[][] = [],
): number {
  let total = 0
  let misses = 0
  let allInTitle = true
  query.forEach((word, i) => {
    const found = bestForWord(
      word,
      i === query.length - 1,
      related[i] ?? [],
      doc,
    )
    if (found.score === 0) misses++
    total += found.score
    if (!found.inTitle) allInTitle = false
  })
  if (misses > (query.length >= 3 ? 1 : 0) || misses === query.length) return 0
  if (misses > 0) total *= 0.5
  if (doc.title.join(" ").includes(query.join(" "))) total += 2
  if (allInTitle) total += 1
  return total
}

/**
 * The ids of the best matching episodes for what was typed, best first, at most `limit`.
 * Ties go to the newest episode, undated last.
 */
export function rankEpisodes(
  input: string,
  docs: SearchDoc[],
  limit = 100,
  related: string[][] = [],
): string[] {
  const query = queryWords(input)
  if (query.length === 0) return []
  const scored: { doc: SearchDoc; score: number }[] = []
  for (const doc of docs) {
    const score = Math.round(scoreDoc(query, doc, related) * 10) / 10
    if (score > 0) scored.push({ doc, score })
  }
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      (a.doc.publishedAt === null ? 1 : 0) -
        (b.doc.publishedAt === null ? 1 : 0) ||
      (b.doc.publishedAt ?? 0) - (a.doc.publishedAt ?? 0) ||
      (a.doc.id < b.doc.id ? -1 : a.doc.id > b.doc.id ? 1 : 0),
  )
  return scored.slice(0, limit).map((entry) => entry.doc.id)
}

/**
 * Makes what the phone answered with safe to use: one list per typed word, lower case and
 * without accents, without the word itself or repeats. A wrong answer gives empty lists.
 */
export function cleanRelated(words: string[], answer: unknown): string[][] {
  return words.map((word, i) => {
    const list = Array.isArray(answer) ? (answer as unknown[])[i] : null
    if (!Array.isArray(list)) return []
    const clean = list
      .filter((item): item is string => typeof item === "string")
      .map(normalize)
      .filter((item) => item !== "" && item !== word && !item.includes(" "))
    return [...new Set(clean)]
  })
}
