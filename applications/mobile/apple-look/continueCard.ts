// LOFI-FORK: which book the Continue card shows, and what it says (see FORK.md).
import { type BookWithRelations } from "@/database/books"

import { bookProgress } from "./bookProgress"
import { carryOn } from "./books/carryOn"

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
): { fraction: number; line: string; left?: number } | null {
  if (book.status?.name === "Read") return null
  const { fraction, ...words } = bookProgress(book, speed)
  if (fraction === null || Math.round(fraction * 100) === 0) return null
  return { fraction, ...words }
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

/** The books that are begun, the one used last first. */
export function begunBooks<T extends Book>(books: readonly T[]): T[] {
  return books
    .filter(isBegun)
    .sort((a, b) => (b.position?.timestamp ?? 0) - (a.position?.timestamp ?? 0))
}

/**
 * Of the books that are begun, the one used last that is on the phone, with the way it goes on
 * there and the other way. Null when none is.
 */
export function continueCard<T extends Book>(books: readonly T[]) {
  for (const book of begunBooks(books)) {
    const ways = carryOn(book)
    if (ways) return { book, ...ways }
  }
  return null
}

/** So many books stand beside the card on the open phone. */
export const BESIDE_CARD = 3

/**
 * How Books' Home begins: the card, and then "Currently Reading" (`reading`) without the card's book.
 * On the open phone (`isOpen`) its first books stand `beside` the card, under that heading, and what
 * comes after them is behind it. Everywhere else, and without a card, it is a `shelf`. So it is one
 * list in one order in every position.
 */
export function topOfHome<T extends Book>(
  books: readonly T[],
  reading: readonly T[],
  isOpen: boolean,
): { card: ReturnType<typeof continueCard<T>>; beside: T[]; shelf: T[] } {
  const card = continueCard(books)
  const next = reading.filter(({ uuid }) => uuid !== card?.book.uuid)
  return card && isOpen
    ? { card, beside: next.slice(0, BESIDE_CARD), shelf: [] }
    : { card, beside: [], shelf: next }
}
