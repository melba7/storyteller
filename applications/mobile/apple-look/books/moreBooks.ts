// LOFI-FORK: what else there is, at the end of a book's page (see docs/POLISH-DESIGN.md, FORK.md).
//
// A pure rule, so that it can be tested without the app.
import { type BookWithRelations } from "@/database/books"

import { inSeriesOrder } from "./seriesOrder"
import { type About } from "./tileWords"

type Book = Pick<BookWithRelations, "uuid" | "authors" | "series">

export interface MoreBooks<T> {
  title: string
  /** The page that the heading opens. */
  about: About
  books: T[]
}

/**
 * The rest of the book's series, in the series' order, and what else its author has written. No book
 * stands in both, so an author who has written only this series has no shelf of their own.
 */
export function moreBooks<T extends Book>(
  book: Book,
  library: readonly T[],
): MoreBooks<T>[] {
  const others = library.filter(({ uuid }) => uuid !== book.uuid)
  const shown = new Set<string>()
  /** Those that no shelf before this one has. */
  const take = (books: T[]) =>
    books.filter(({ uuid }) => !shown.has(uuid) && shown.add(uuid))
  const inSeries = book.series.map(({ uuid, name }) => ({
    title: `More in ${name}`,
    about: { group: "series" as const, uuid },
    books: take(inSeriesOrder(others, uuid)),
  }))
  const [writer] = book.authors
  const byWriter = writer
    ? [
        {
          title: `More by ${writer.name}`,
          about: { group: "author" as const, uuid: writer.uuid },
          books: take(
            others.filter(({ authors }) =>
              authors.some(({ uuid }) => uuid === writer.uuid),
            ),
          ),
        },
      ]
    : []
  return [...inSeries, ...byWriter].filter(({ books }) => books.length > 0)
}
