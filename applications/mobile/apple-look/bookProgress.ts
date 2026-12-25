// LOFI-FORK: how far into a book one is, in words (see FORK.md).
import { type BookWithRelations } from "@/database/books"
import { formatTimeHuman } from "@/store/selectors/bookshelfSelectors"

type Book = Pick<BookWithRelations, "position" | "audiobook" | "readaloud">

type ReadingOrder = readonly { duration?: number | undefined }[] | undefined

/** The seconds in all the files, or null when one of them does not say its length. */
function lengthOf(files: ReadingOrder): number | null {
  if (!files?.length) return null
  let total = 0
  for (const { duration } of files) {
    if (!duration || !(duration > 0)) return null
    total += duration
  }
  return total
}

/** How long the book is heard, in seconds, or null when the phone does not have its audio's lengths. */
export function bookLength(
  book: Pick<BookWithRelations, "audiobook" | "readaloud">,
): number | null {
  return (
    lengthOf(book.audiobook?.manifest?.readingOrder) ??
    lengthOf(book.readaloud?.audioManifest?.readingOrder)
  )
}

/**
 * The share of the book behind the listener (0 to 1, null when not known) and the line that
 * says it: "35%", with " · 6 hr 2 min left" when the phone has the audio's length. It never
 * guesses, so the line is empty for a book with no place. `speed` is the one the book is listened
 * to at, as in its player.
 */
export function bookProgress(
  book: Book,
  speed = 1,
): {
  fraction: number | null
  line: string
  /** The seconds that are left, when the phone has the audio's length. */
  left?: number
} {
  const total = book.position?.locator?.locations?.totalProgression
  if (total === undefined || !Number.isFinite(total)) {
    return { fraction: null, line: "" }
  }
  const fraction = Math.min(1, Math.max(0, total))
  const length = bookLength(book)
  const left = length === null ? 0 : (length * (1 - fraction)) / speed
  const percent = `${Math.round(fraction * 100)}%`
  return left >= 60
    ? { fraction, line: `${percent} · ${formatTimeHuman(left)} left`, left }
    : { fraction, line: percent }
}
