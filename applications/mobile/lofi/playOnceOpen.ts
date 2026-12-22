// LOFI-FORK: plays a book as soon as it is open at its place (see FORK.md).
//
// Opening a book loads its audio and only then goes to the saved place. A play in between starts at
// the front of the book and moves the place there. So the wish to play waits here, and
// bookOpenFailure.ts, which wraps the opening, says when it has ended.
import { logger } from "@/logger"
import { Storyteller } from "@/modules/readium"
import { type UUID } from "@/uuid"

type Opening = {
  bookUuid: UUID
  format: "readaloud" | "ebook" | "audiobook"
}

let wanted: Opening | null = null

/** Plays the book once its opening has ended. Another book opened first ends the wish. */
export function playOnceOpen(book: Opening) {
  wanted = book
}

/** A book is open, at its place. */
export function bookIsOpen({ bookUuid, format }: Opening) {
  const plays = wanted?.bookUuid === bookUuid && wanted.format === format
  wanted = null
  if (!plays) return
  Storyteller.play().catch((error: unknown) => {
    logger.error("The book did not start to play")
    logger.error(error)
  })
}

/** The opening failed. */
export function bookDidNotOpen() {
  wanted = null
}
