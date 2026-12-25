// LOFI-FORK: the orders in which Books' Library shows all books (see FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { type BookWithRelations } from "@/database/books"

export type BookSort = "title" | "author" | "added"

export const BOOK_SORTS: readonly { id: BookSort; title: string }[] = [
  { id: "title", title: "Title" },
  { id: "author", title: "Author" },
  { id: "added", title: "Date Added" },
]

type Book = Pick<BookWithRelations, "title" | "authors" | "createdAt">

/** "The Salt Road" stands at S, as on a shelf in a library. */
const titleKey = (title: string) =>
  title.trim().replace(/^(the|an|a)\s+(?=\S)/i, "")

/** Authors go by their last name. A server says how a name is filed; a file's own book may not. */
function authorKey({ authors: [author] }: Book): string {
  if (!author) return ""
  if (author.fileAs) return author.fileAs
  const names = author.name.trim().split(/\s+/)
  return [names.at(-1), ...names.slice(0, -1)].join(" ")
}

const compare = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })

/** All books in the order asked for. Books without an author come last. */
export function sortBooks<T extends Book>(
  books: readonly T[],
  sort: BookSort,
): T[] {
  if (sort === "added") {
    return books
      .map((book) => ({ book, added: new Date(book.createdAt).valueOf() }))
      .sort((a, b) => b.added - a.added)
      .map(({ book }) => book)
  }
  // The names are made ready once, not with every comparison.
  return books
    .map((book) => ({
      book,
      title: titleKey(book.title),
      author: sort === "author" ? authorKey(book) : "",
    }))
    .sort(
      (a, b) =>
        Number(a.author === "") - Number(b.author === "") ||
        compare(a.author, b.author) ||
        compare(a.title, b.title),
    )
    .map(({ book }) => book)
}
