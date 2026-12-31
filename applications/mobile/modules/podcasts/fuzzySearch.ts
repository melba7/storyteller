// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
//
// Pure rules for finding episodes by what the listener types: lower case, no accents or
// punctuation, a start of a word, a typo or two, and words that mean nearly the same.
// wordIndex.ts has the words of the episodes and puts these rules to use.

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
 * How well a word of an episode matches the typed `word`: 1 for the same word, 0.9 for one that begins
 * with it (the last typed word may be any length, the others 3 letters or more), 0.6 for a word with
 * typos, 0.5 for one it stands in (4 letters or more), 0 for no match.
 */
export function wordMatcher(
  word: string,
  isLast: boolean,
): (token: string) => number {
  const allowed = allowedTypos(word)
  const startIsEnough = isLast || word.length >= 3
  return (token) => {
    if (token === word) return 1
    if (startIsEnough && token.startsWith(word)) return 0.9
    if (
      allowed > 0 &&
      token[0] === word[0] &&
      editDistance(word, token, allowed) <= allowed
    ) {
      return 0.6
    }
    return word.length >= 4 && token.includes(word) ? 0.5 : 0
  }
}

/** Related words count for less than the typed ones. */
const RELATED_WEIGHT = 0.4

/** The same for the words that mean nearly the same: only the same word or the start of one counts. */
export function relatedMatcher(
  related: readonly string[],
): (token: string) => number {
  return (token) => {
    if (related.includes(token)) return RELATED_WEIGHT
    return related.some((word) => word.length >= 3 && token.startsWith(word))
      ? 0.9 * RELATED_WEIGHT
      : 0
  }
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
