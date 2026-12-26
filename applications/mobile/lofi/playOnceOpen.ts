// LOFI-FORK: plays a book, or skips in it, as soon as it is open at its place (see FORK.md).
//
// Opening a book loads its audio and only then goes to the saved place. A play in between starts at
// the front of the book and moves the place there. So the wish to play or to skip waits here, and
// bookOpenFailure.ts, which wraps the opening, says when it has ended.
import { logger } from "@/logger"
import { Storyteller } from "@/modules/readium"
import { type UUID } from "@/uuid"

type Opening = {
  bookUuid: UUID
  format: "readaloud" | "ebook" | "audiobook"
}

type Wish = Opening & { plays: boolean; seconds: number }

let wanted: Wish | null = null

/** What is wished for this book by now. Another book's wish ends. */
function wishFor(book: Opening): Wish {
  return isWanted(book) && wanted
    ? wanted
    : { ...book, plays: false, seconds: 0 }
}

const isWanted = ({ bookUuid, format }: Opening) =>
  wanted?.bookUuid === bookUuid && wanted.format === format

/** Plays the book once its opening has ended. Another book opened first ends the wish. */
export function playOnceOpen(book: Opening) {
  wanted = { ...wishFor(book), plays: true }
}

/** Skips in the book once its opening has ended. Every touch until then counts. */
export function skipOnceOpen(book: Opening, seconds: number) {
  const wish = wishFor(book)
  wanted = { ...wish, seconds: wish.seconds + seconds }
}

/** A book is open, at its place. */
export function bookIsOpen(book: Opening) {
  const wish = isWanted(book) ? wanted : null
  wanted = null
  if (!wish) return
  carryOut(wish).catch((error: unknown) => {
    logger.error("The book did not start to play")
    logger.error(error)
  })
}

async function carryOut({ plays, seconds }: Wish) {
  if (seconds !== 0) await Storyteller.seekBy(seconds)
  if (plays) await Storyteller.play()
}

/** The opening failed. */
export function bookDidNotOpen() {
  wanted = null
}
