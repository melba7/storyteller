// LOFI-FORK: the books of a series, one after the other (see FORK.md).
import { type BookWithRelations } from "@/database/books"
import { type UUID } from "@/uuid"

/** In the series' own order. Books whose number is not known come last, as they were. */
export function inSeriesOrder<T extends Pick<BookWithRelations, "series">>(
  books: readonly T[],
  uuid: UUID,
): T[] {
  return books
    .flatMap((book) => {
      const place = book.series.find((series) => series.uuid === uuid)
      return place ? [{ book, at: place.position ?? Number.MAX_VALUE }] : []
    })
    .sort((a, b) => a.at - b.at)
    .map(({ book }) => book)
}
