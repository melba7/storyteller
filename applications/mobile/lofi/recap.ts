// LOFI-FORK: "Previously", the short recap after some days away (see FORK.md).
//
// Pure rules: when a recap is offered, which words of the book it is made from, and how it is put
// together. Only words before the listener's place are ever read, so it can give nothing away.
// The phone's own language model does the telling (`Podcasts.retellBook`). It is a small one: asked
// to sum up many pages it copies them, repeats itself or mixes up the people. What it does well is
// one sentence about each minute of the book, so that is what it is asked for.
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

/** What the model is asked in one question: the minutes to tell, and the words before them. */
export type RecapPiece = { before: string; parts: string[] }

/** The letters of about a minute of listening. Less than this before the place is not told. */
const PART = 1000
/** The minutes in one question. */
const PARTS = 4
/** The questions: about a quarter of an hour. */
const PIECES = 3
/** The letters before a question that tell who "he" is. */
const BEFORE = 400
/** Chinese, Japanese and Korean letters say as much as four of others, and cost the model as much. */
const HEAVY = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g

/** A sentence with its marks and the space after it, or what is left without a mark. */
const SENTENCE =
  /[^.!?\u2026\u3002\uff01\uff1f]*[.!?\u2026\u3002\uff01\uff1f]+[\p{Pe}\p{Pf}"']*\s*|[^.!?\u2026\u3002\uff01\uff1f]+$/gu

/** The text in parts of at most `size` letters, cut between sentences and counted from its end. */
function cut(text: string, size: number): string[] {
  const parts: string[] = []
  let part = ""
  for (const sentence of (text.match(SENTENCE) ?? []).reverse()) {
    if (part !== "" && part.length + sentence.length > size) {
      parts.unshift(part.trim())
      part = ""
    }
    part = sentence.slice(-size) + part
  }
  // A few words that are left at the front are no part of their own.
  if (part.length < size / 3 && parts.length > 0) {
    parts[0] = `${part}${parts[0]}`
  } else {
    parts.unshift(part.trim())
  }
  return parts
}

/** The words before the place, the oldest first. Empty when there are too few. */
export function recapPieces(
  chapters: readonly SearchChapter[],
  place: Place,
): RecapPiece[] {
  // A part more than is told, for the words before the first question.
  const most = PART * (PARTS * PIECES + 1)
  let read = chapters[place.chapter]?.text.slice(0, place.at) ?? ""
  for (let i = place.chapter - 1; i >= 0 && read.length < most; i--) {
    read = `${chapters[i]!.text}\n${read}`
  }
  const heavy = (read.match(HEAVY)?.length ?? 0) > read.length / 4
  const weight = heavy ? 4 : 1
  if (read.trim().length < PART / weight) return []

  let text = read.slice(-most / weight)
  if (text.length < read.length) {
    // The first sentence began before the cut.
    const begun = text.match(SENTENCE)?.[0]?.length ?? 0
    if (begun < text.length) text = text.slice(begun)
  }
  const parts = cut(text, PART / weight)
  const pieces: RecapPiece[] = []
  for (
    let end = parts.length;
    end > 0 && pieces.length < PIECES;
    end -= PARTS
  ) {
    // Asked about one minute alone, the model tells it in ten little sentences.
    if (end === 1 && pieces.length > 0) break
    const start = Math.max(end - PARTS, 0)
    const last = parts[start - 1]
    pieces.unshift({
      before: last ? cut(last, BEFORE / weight).at(-1)! : "",
      parts: parts.slice(start, end),
    })
  }
  return pieces
}

/** The number or the mark in front of an answer's line. */
const NUMBER = /^[\s*#\u2022-]*(?:\[?\d{1,2}(?:[\].):]+\s+|[\uff0e\u3001]\s*))?/
/** The end of a whole sentence. */
const ENDED = /[.!?\u2026\u3002\uff01\uff1f][\p{Pe}\p{Pf}"']*$/u

/**
 * The sentences of an answer, one to a line. Without its headings, without a last sentence that was
 * cut off, and each only once: the model may go round in circles.
 */
export function toldSentences(answer: string): string[] {
  const lines = answer
    .replaceAll("**", "")
    .split("\n")
    .map((line) => line.replace(NUMBER, "").trim())
  return [...new Set(lines.filter((line) => ENDED.test(line)))]
}

/**
 * Asks for one piece after the other, and gives what was told of each: `onTold` hears it as soon as
 * it is there. `ask` gives null for a piece the model will not read, which is left out.
 */
export async function retell(
  pieces: readonly RecapPiece[],
  ask: (piece: RecapPiece) => Promise<string | null>,
  onTold: (sofar: string[]) => void,
): Promise<string[]> {
  let told: string[] = []
  for (const piece of pieces) {
    const sentences = toldSentences((await ask(piece)) ?? "")
    if (sentences.length === 0) continue
    told = [...told, sentences.join(" ")]
    onTold(told)
  }
  return told
}
