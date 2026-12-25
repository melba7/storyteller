// LOFI-FORK: the one quiet line under a book's title (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { type BookWithRelations } from "@/database/books"
import { shortLength, spokenLength } from "@/modules/podcasts/lengths"

type Book = Pick<
  BookWithRelations,
  "status" | "authors" | "ebook" | "audiobook" | "readaloud"
>

export interface TileWords {
  text: string
  /**
   * The small sign before the words: a ring that fills while the book is fetched (0 to 1), or a
   * check for a book that is read.
   */
  sign?: { ring: number } | "read"
  /** What VoiceOver reads, where the words alone say too little. */
  said?: string
}

/**
 * How long a book goes on, for a line that has room for two words: "42m left", and in whole hours
 * from an hour on, "12h left". `write` is `spokenLength` for VoiceOver.
 */
export function timeLeft(seconds: number, write = shortLength): string {
  const minutes = Math.round(seconds / 60)
  const about = minutes < 60 ? seconds : Math.round(minutes / 60) * 3600
  return `${write(about)} left`
}

/** The download that is under way or waits, the running one first. */
function download(book: Book): TileWords | null {
  const files = [book.readaloud, book.audiobook, book.ebook]
  const running = files.find((file) => file?.downloadStatus === "DOWNLOADING")
  if (running) {
    const part = Math.min(1, Math.max(0, (running.downloadProgress || 0) / 100))
    const percent = `${Math.round(part * 100)}%`
    return {
      text: percent,
      sign: { ring: part },
      said: `Downloading, ${percent}`,
    }
  }
  return files.some((file) => file?.downloadStatus === "QUEUED")
    ? { text: "Waiting", sign: { ring: 0 }, said: "Waiting to download" }
    : null
}

/**
 * What stands under the title: how far a download is, else how much of a book that is begun is
 * left, else who wrote it. A book that is read keeps its author, after a small check.
 */
export function tileWords(
  book: Book,
  progress: { fraction: number; left?: number } | null,
): TileWords {
  const fetched = download(book)
  if (fetched) return fetched
  if (progress) {
    const { fraction, left } = progress
    if (left !== undefined && left >= 60) {
      return { text: timeLeft(left), said: timeLeft(left, spokenLength) }
    }
    const percent = `${Math.round(fraction * 100)}%`
    return { text: percent, said: `${percent} read` }
  }
  const author = book.authors[0]?.name ?? ""
  if (book.status?.name !== "Read") return { text: author }
  return {
    text: author || "Read",
    sign: "read",
    said: author ? `${author}, read` : "Read",
  }
}
