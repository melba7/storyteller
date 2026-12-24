// LOFI-FORK: the podcasts section's search on a show's page (see FORK.md).
//
// Pure rules for searching one show: its episodes' titles and notes (the forgiving rules of
// fuzzySearch.ts) and the words said in its transcribed episodes (Swift's
// TranscriptSearch.ranked), joined into one list, best match first.
import { type SearchDoc, makeDoc, queryWords, scoreDoc } from "./fuzzySearch"
import type { SpokenEpisodeMatch } from "./index"

/**
 * An episode's search words for its show's page. The show's name is left out: every episode
 * on the page shares it, so it would match them all.
 */
export function showDoc(episode: {
  id: string
  title: string
  notes: string | null
  publishedAt: number | null
}): SearchDoc {
  return makeDoc({
    id: episode.id,
    title: episode.title,
    showTitle: "",
    notes: episode.notes ?? "",
    publishedAt: episode.publishedAt,
  })
}

/** The most matching lines that still add to the score. */
const LINES_COUNTED = 20

/**
 * How well the words said match: 1.5 for the words said together as typed, 0.75 for all of
 * them said in one line, plus up to 1 for how many lines match. At most 2.5, below a title that
 * holds the words (3 a word), above notes that hold them (1 a word).
 */
export function spokenScore(match: SpokenEpisodeMatch): number {
  const lines = Math.min(Math.max(match.lines, 1), LINES_COUNTED)
  return (
    (match.phrase ? 1.5 : 0.75) +
    Math.log2(1 + lines) / Math.log2(1 + LINES_COUNTED)
  )
}

export type ShowSearchHit = {
  id: string
  score: number
  /** Where the words are said, when the episode's transcript has them. */
  spoken: SpokenEpisodeMatch | null
}

/**
 * The show's episodes that match what was typed, best first. An episode's score is how well
 * its title and notes match (per typed word, so that long queries do not count for more) plus
 * how well its transcript matches. Ties go to the newest episode. Transcript matches of
 * episodes not in `docs` are left out. `related[i]` are words that mean nearly the same as the
 * i-th typed word.
 */
export function rankShowSearch(
  input: string,
  docs: readonly SearchDoc[],
  spoken: readonly SpokenEpisodeMatch[],
  related: string[][] = [],
): ShowSearchHit[] {
  const words = queryWords(input)
  if (words.length === 0) return []
  const saidIn = new Map(spoken.map((match) => [match.episodeId, match]))
  const found: { hit: ShowSearchHit; publishedAt: number | null }[] = []
  for (const doc of docs) {
    const written = scoreDoc(words, doc, related) / words.length
    const said = saidIn.get(doc.id) ?? null
    const score = written + (said ? spokenScore(said) : 0)
    if (score > 0) {
      found.push({
        hit: { id: doc.id, score: Math.round(score * 100) / 100, spoken: said },
        publishedAt: doc.publishedAt,
      })
    }
  }
  found.sort(
    (a, b) =>
      b.hit.score - a.hit.score ||
      (b.publishedAt ?? -Infinity) - (a.publishedAt ?? -Infinity),
  )
  return found.map((entry) => entry.hit)
}
