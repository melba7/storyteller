// LOFI-FORK: the book that comes next in each series (see FORK.md).
import { type BookWithRelations } from "@/database/books"

import { inSeriesOrder } from "./seriesOrder"

type Book = Pick<BookWithRelations, "uuid" | "series" | "status">

const isRead = ({ status }: Book) => status?.name === "Read"
const isBegun = (book: Book) => isRead(book) || book.status?.name === "Reading"

/**
 * For every series that Mo has read a book of: the first one after those he has read or is reading.
 * Upstream's `filterNextUp` takes the last one that is not read, so of four books of which one was
 * read it named the fourth.
 */
export function nextUp<T extends Book>(books: readonly T[]): T[] {
  const ids = new Set(
    books.flatMap(({ series }) => series.map(({ uuid }) => uuid)),
  )
  const next = [...ids].flatMap((uuid) => {
    // A book without a number has no place in the order.
    const order = inSeriesOrder(books, uuid).filter(({ series }) =>
      series.some((one) => one.uuid === uuid && one.position !== null),
    )
    const after = order.slice(order.findLastIndex(isBegun) + 1)
    return order.some(isRead) ? after.slice(0, 1) : []
  })
  // A book can be the next one of two series.
  return [...new Set(next)]
}
