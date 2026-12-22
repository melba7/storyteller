// LOFI-FORK: asking the phone's model for the recap of a book (see FORK.md).
import { Podcasts } from "@/modules/podcasts/index"
import {
  type ReadiumLink,
  type ReadiumLocator,
} from "@/modules/readium/src/Readium.types"
import { type UUID } from "@/uuid"

import { placeInBook } from "./bookSearch"
import { readBookText } from "./readBookText"
import { recapPieces, retell } from "./recap"

/** The recap in paragraphs, or why there is none (`again` when trying once more can help). */
export type Recap = { told: string[] } | { why: string; again?: boolean }

/** The last recap, so a sheet that is opened again shows it at once. */
let last: { key: string; told: string[] } | null = null

/** What happened in an open book up to `locator`. `onTold` hears each paragraph as it is told. */
export async function tellRecap(
  bookUuid: UUID,
  format: "ebook" | "readaloud",
  pages: readonly ReadiumLink[],
  locator: ReadiumLocator | undefined,
  onTold: (sofar: string[]) => void,
): Promise<Recap> {
  try {
    const chapters = await readBookText(bookUuid, format, pages)
    const place = placeInBook(chapters, locator)
    if (!place || chapters.length === 0) {
      return { why: "The words of this book can't be read." }
    }
    const key = `${bookUuid} ${place.chapter} ${place.at}`
    if (last?.key === key) return { told: last.told }

    const pieces = recapPieces(chapters, place)
    if (pieces.length === 0) {
      return { why: "You are only at the start of this book." }
    }
    const unavailable = await Podcasts!.recapUnavailable()
    if (unavailable !== null) return { why: unavailable }
    const told = await retell(
      pieces,
      ({ parts, before }) => Podcasts!.retellBook(parts, before),
      onTold,
    )
    if (told.length === 0) {
      return { why: "The iPhone's model would not retell these pages." }
    }
    last = { key, told }
    return { told }
  } catch {
    return {
      why: "The recap did not work. Try again in a moment.",
      again: true,
    }
  }
}
