// LOFI-FORK: which book the Continue card shows, and what it says (see FORK.md).
import { type BookWithRelations } from "@/database/books"

import { bookProgress } from "./bookProgress"

type Book = Pick<
  BookWithRelations,
  "uuid" | "status" | "position" | "ebook" | "audiobook" | "readaloud"
>

/**
 * The bar and line of a book that is begun. Null at the start, where "0%" says nothing, and for a
 * book that is marked as read, wherever it was left: a tile shows its author there instead.
 */
export function shownProgress(
  book: Book,
  speed?: number,
): { fraction: number; line: string } | null {
  if (book.status?.name === "Read") return null
  const { fraction, line } = bookProgress(book, speed)
  if (fraction === null || Math.round(fraction * 100) === 0) return null
  return { fraction, line }
}

/**
 * A progress line short enough for a tile: "35% · 6h 2m left". The spaces that don't break are
 * all but the one after the dot, so a line that must wrap wraps there.
 */
export function tileLine(line: string): string {
  const [percent, ...rest] = line
    .replace(/(\d+) hr 0 min/, "$1h")
    .replace(/(\d+) hr/, "$1h")
    .replace(/(\d+) min/, "$1m")
    .split(" · ")
  if (rest.length === 0) return percent ?? ""
  return `${percent}\u00a0· ${rest.join(" ").replaceAll(" ", "\u00a0")}`
}

/**
 * A book can be begun and still say "To read": the reader has put it back there, or its place came
 * from a server that has not marked it yet.
 */
function isBegun({ status, position }: Book): boolean {
  if (status?.name === "Reading") return true
  const at = position?.locator?.locations?.totalProgression ?? 0
  return status?.name !== "Read" && at > 0
}

/**
 * Of the books that are begun, the one used last that is on the phone, with what can be done
 * with it there. Null when none is.
 */
export function continueCard<T extends Book>(books: readonly T[]) {
  const begun = books
    .filter(isBegun)
    .sort((a, b) => (b.position?.timestamp ?? 0) - (a.position?.timestamp ?? 0))
  for (const book of begun) {
    const has = (format: "ebook" | "audiobook" | "readaloud") =>
      book[format]?.downloadStatus === "DOWNLOADED"
    const readaloud = has("readaloud")
    const listen = readaloud
      ? ("readaloud" as const)
      : has("audiobook")
        ? ("audiobook" as const)
        : null
    const read = readaloud
      ? ("readaloud" as const)
      : has("ebook")
        ? ("ebook" as const)
        : null
    if (!listen && !read) continue
    const kind = readaloud ? "Readaloud" : listen ? "Audiobook" : "Ebook"
    return { book, kind, listen, read }
  }
  return null
}
