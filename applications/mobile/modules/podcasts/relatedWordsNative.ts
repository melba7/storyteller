// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
//
// Asks the phone's word embedding for words that mean nearly the same as the typed ones, so
// "car" can find "automobile". Where there is no native module, or it is slow or fails, there
// are simply no related words. Not imported by any test.
import { cleanRelated, queryWords } from "./fuzzySearch"
import { Podcasts } from "./index"

const WAIT_MS = 300

/** Words shorter than this are not looked up: they have too many meanings. */
const MIN_LETTERS = 4

/** The related words of each word of what was typed (one list per word, often empty). */
export async function relatedWordsFor(input: string): Promise<string[][]> {
  const words = queryWords(input)
  const none = words.map(() => [])
  if (!Podcasts?.relatedWords || !words.some((w) => w.length >= MIN_LETTERS)) {
    return none
  }
  try {
    const ask = words.map((word) => (word.length >= MIN_LETTERS ? word : ""))
    let timer: ReturnType<typeof setTimeout> | undefined
    const wait = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), WAIT_MS)
    })
    const answer = await Promise.race([Podcasts.relatedWords(ask), wait])
    clearTimeout(timer)
    return cleanRelated(words, answer)
  } catch {
    return none
  }
}
