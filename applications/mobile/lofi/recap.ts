// LOFI-FORK: "Previously", the short recap after some days away (see FORK.md).
//
// Pure rules: when a recap is offered, which words of the book it is made from, and how it is put
// together. Only words before the listener's place are ever read, so it can give nothing away.
// The phone's own language model does the telling (`Podcasts.retellBook`).
import { type Place, type SearchChapter } from "./bookSearch"

const DAY = 24 * 60 * 60 * 1000
/** A recap is offered after this many days. */
const AWAY = 3

/** The whole days since the book was last read, or null when it is too soon for a recap. */
export function daysAway(
  since: number | undefined,
  now: number,
): number | null {
  if (!since) return null
  const days = Math.floor((now - since) / DAY)
  return days >= AWAY ? days : null
}

/** The letters of one question: with the answer the model holds about 4,000 tokens. */
const PIECE = 8000
/** About half an hour of listening. */
const PIECES = 3
/** Less than this, about a minute of listening, is not worth telling. */
const LEAST = 1000
/** Chinese, Japanese and Korean letters are a token each, where English has four to a token. */
const HEAVY = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/

/** A sentence with its marks and the space after it, or what is left without a mark. */
const SENTENCE =
  /[^.!?\u2026\u3002\uff01\uff1f]*[.!?\u2026\u3002\uff01\uff1f]+[\p{Pe}\p{Pf}"']*\s*|[^.!?\u2026\u3002\uff01\uff1f]+$/gu

/** The words before the place, the oldest first, cut between sentences. Empty when too few. */
export function recapPieces(
  chapters: readonly SearchChapter[],
  place: Place,
): string[] {
  let read = chapters[place.chapter]?.text.slice(0, place.at) ?? ""
  const size = HEAVY.test(read) ? PIECE / 4 : PIECE
  for (let i = place.chapter - 1; i >= 0 && read.length < size * PIECES; i--) {
    read = `${chapters[i]!.text}\n${read}`
  }
  if (read.trim().length < LEAST) return []

  const cut = read.length > size * PIECES
  const sentences = read.slice(-size * PIECES).match(SENTENCE) ?? []
  // The first one began before the cut.
  if (cut) sentences.shift()

  const pieces: string[] = []
  let piece = ""
  for (const sentence of sentences.reverse()) {
    if (piece !== "" && piece.length + sentence.length > size) {
      pieces.unshift(piece.trim())
      piece = ""
    }
    piece = sentence.slice(-size) + piece
  }
  pieces.unshift(piece.trim())
  return pieces.slice(-PIECES)
}

/**
 * Asks for each piece with what was told of the ones before it, so the last answer is the recap.
 * `ask` gives null for a piece the model will not read. Null when it read none.
 */
export async function retell(
  pieces: readonly string[],
  ask: (piece: string, told: string) => Promise<string | null>,
): Promise<string | null> {
  let told = ""
  for (const piece of pieces) told = (await ask(piece, told)) ?? told
  return told === "" ? null : told
}
