// LOFI-FORK: the listening stats of the Books section (see FORK.md). Swift counts the time (it has
// to, with the screen locked); these rules only read what it sends and shape it for the screen.
import { readStats } from "@/modules/podcasts/stats"

/** What Swift's `getBookStats` sends, in seconds. Days are the phone's local days "yyyy-MM-dd". */
export type BookStats = {
  listened: number
  savedBySpeed: number
  days: Record<string, number>
  /** Seconds listened per book, by the book's uuid. */
  books: Record<string, number>
}

/** Reads the native stats; anything that is not a good number is left out. */
export function readBookStats(raw: unknown): BookStats {
  const { listened, savedBySpeed, days } = readStats(raw)
  const given =
    raw && typeof raw === "object" && "books" in raw ? raw.books : null
  const books: Record<string, number> = {}
  if (given && typeof given === "object" && !Array.isArray(given)) {
    for (const [uuid, seconds] of Object.entries(given)) {
      if (
        typeof seconds === "number" &&
        Number.isFinite(seconds) &&
        seconds > 0
      ) {
        books[uuid] = seconds
      }
    }
  }
  return { listened, savedBySpeed, days, books }
}

/**
 * The books of the library by the time listened to them, the longest first, and the time of the
 * books that are not in the library any more, added up.
 */
export function booksByTime<B extends { uuid: string; title: string }>(
  times: Readonly<Record<string, number>>,
  library: readonly B[],
): { rows: { book: B; seconds: number }[]; gone: number } {
  const byUuid = new Map(library.map((book) => [book.uuid, book]))
  const rows: { book: B; seconds: number }[] = []
  let gone = 0
  for (const [uuid, seconds] of Object.entries(times)) {
    const book = byUuid.get(uuid)
    if (book) rows.push({ book, seconds })
    else gone += seconds
  }
  rows.sort(
    (a, b) => b.seconds - a.seconds || a.book.title.localeCompare(b.book.title),
  )
  return { rows, gone }
}
