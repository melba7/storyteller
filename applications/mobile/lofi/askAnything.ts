// LOFI-FORK: asking the phone's model a question about an open book (see FORK.md).
import { Podcasts } from "@/modules/podcasts/index"
import {
  type ReadiumLink,
  type ReadiumLocator,
} from "@/modules/readium/src/Readium.types"
import { type UUID } from "@/uuid"

import { LETTERS, type Passage, askPassages, readAnswer } from "./askBook"
import { CLAUDE_LETTERS, CLAUDE_MOST, askClaude } from "./askClaude"
import {
  type Found,
  type Place,
  type SearchChapter,
  placeInBook,
  readSoFar,
} from "./bookSearch"
import { readBookText } from "./readBookText"

/** The answer and the passages it came from, or why there is none (`again` when trying can help). */
export type Asked =
  | {
      answer: string
      sources: Passage[]
      chapters: SearchChapter[]
      /** Where the passages stop: the reader's place, or nothing for the whole book. */
      upTo: Place | null
      /** Answered online by Claude. */
      online: boolean
    }
  | { why: string; again?: boolean; key?: boolean }

/** Where the listener is, as the sheet saw it when it opened. */
export type AskPlace = {
  locator: ReadiumLocator | undefined
  /** The size of the reader's text: with large letters a page has fewer of them. */
  scale?: number | undefined
  /** A passage or a find that was opened from the sheet, and the place from before it. */
  find?: Found | null
  returnTo?: ReadiumLocator | null | undefined
}

export type AskWhat = {
  question: string
  /** "No spoilers" is off. */
  whole?: boolean
  /** The question and answer before, so that "Why did he do that?" knows who is meant. */
  earlier?: { question: string; answer: string } | null
  /** Mo's Claude key: Claude answers online in place of the iPhone's model. */
  claude?: string | null
}

/** The answer to a question from the book up to the listener's place, or from all of it. */
export async function askAnything(
  bookUuid: UUID,
  format: "ebook" | "readaloud",
  pages: readonly ReadiumLink[],
  { locator, scale, find = null, returnTo = null }: AskPlace,
  { question, whole = false, earlier = null, claude = null }: AskWhat,
): Promise<Asked> {
  try {
    const chapters = await readBookText(bookUuid, format, pages)
    const now = placeInBook(chapters, locator, scale)
    // After a look at a passage the place is still where the listener had read to.
    const place = readSoFar(
      find,
      now,
      returnTo ? placeInBook(chapters, returnTo, scale) : null,
    )
    if (!place || chapters.length === 0) {
      return { why: "The words of this book can’t be read." }
    }
    // A place told as a part of the chapter may be off: only what lies surely before it counts.
    const upTo = place.off ? { ...place, end: place.at } : place
    const options = claude
      ? {
          whole,
          earlier: earlier?.question ?? "",
          letters: CLAUDE_LETTERS,
          most: CLAUDE_MOST,
          recent: 8,
        }
      : { whole, earlier: earlier?.question ?? "" }
    let passages = askPassages(chapters, upTo, question, options)
    if (passages.length === 0) {
      return { why: "You are only at the start of this book." }
    }
    const context = earlier ? `${earlier.question}\n${earlier.answer}` : ""
    const texts = () => passages.map((each) => each.text)
    let answer: string | null
    if (claude) {
      const said = await askClaude(claude, question, texts(), whole, context)
      if ("why" in said) return said
      answer = said.answer
    } else {
      const unavailable = await Podcasts!.recapUnavailable()
      if (unavailable !== null) return { why: unavailable }
      const ask = () => Podcasts!.askBook(question, texts(), whole, context)
      answer = await ask()
      if (answer === null && passages.length > 3) {
        // The model would not read them all, too long or one passage it will not touch: fewer.
        passages = askPassages(chapters, upTo, question, {
          ...options,
          letters: LETTERS / 2,
        })
        answer = await ask()
      }
    }
    const { text, cited } = readAnswer(answer ?? "", passages.length)
    if (text === "") {
      return {
        why: claude
          ? "Claude would not answer this one."
          : "The iPhone’s model would not answer this one.",
      }
    }
    return {
      answer: text,
      sources: cited.map((i) => passages[i]!),
      chapters,
      upTo: whole ? null : upTo,
      online: claude !== null,
    }
  } catch {
    return { why: "Try again in a moment.", again: true }
  }
}
