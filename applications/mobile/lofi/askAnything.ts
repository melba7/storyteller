// LOFI-FORK: asking the phone's model a question about an open book (see FORK.md).
import { Podcasts } from "@/modules/podcasts/index"
import {
  type ReadiumLink,
  type ReadiumLocator,
} from "@/modules/readium/src/Readium.types"
import { type UUID } from "@/uuid"

import { type Passage, askPassages, readAnswer } from "./askBook"
import { type SearchChapter, placeInBook } from "./bookSearch"
import { readBookText } from "./readBookText"

/** The answer and the passages it came from, or why there is none (`again` when trying can help). */
export type Asked =
  | { answer: string; sources: Passage[]; chapters: SearchChapter[] }
  | { why: string; again?: boolean }

/** The answer to `question` from the book up to `locator`, or from all of it when `whole`. */
export async function askAnything(
  bookUuid: UUID,
  format: "ebook" | "readaloud",
  pages: readonly ReadiumLink[],
  locator: ReadiumLocator | undefined,
  question: string,
  whole = false,
): Promise<Asked> {
  try {
    const chapters = await readBookText(bookUuid, format, pages)
    const place = placeInBook(chapters, locator)
    if (!place || chapters.length === 0) {
      return { why: "The words of this book can’t be read." }
    }
    const passages = askPassages(chapters, place, question, whole)
    if (passages.length === 0) {
      return { why: "You are only at the start of this book." }
    }
    const unavailable = await Podcasts!.recapUnavailable()
    if (unavailable !== null) return { why: unavailable }
    const answer = await Podcasts!.askBook(
      question,
      passages.map((each) => each.text),
    )
    const { text, cited } = readAnswer(answer ?? "", passages.length)
    if (text === "") {
      return { why: "The iPhone’s model would not answer this one." }
    }
    return { answer: text, sources: cited.map((i) => passages[i]!), chapters }
  } catch {
    return { why: "Try again in a moment.", again: true }
  }
}
