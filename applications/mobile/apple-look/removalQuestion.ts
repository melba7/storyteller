// LOFI-FORK: the question before a book's files go (see FORK.md).
import { type BookWithRelations } from "@/database/books"

type Format = "ebook" | "audiobook" | "readaloud"

/**
 * Whether removing `format` takes the whole book out of the library: a book that no server has,
 * with nothing else of it on the phone.
 */
export function removalTakesBook(
  book: Pick<
    BookWithRelations,
    "serverUuid" | "ebook" | "audiobook" | "readaloud"
  >,
  format: Format,
) {
  if (book.serverUuid) return false
  return (["ebook", "audiobook", "readaloud"] as const).every(
    (other) => other === format || book[other]?.downloadStatus !== "DOWNLOADED",
  )
}

/** What the question says. */
export function removalQuestion(
  book: Parameters<typeof removalTakesBook>[0] &
    Pick<BookWithRelations, "title">,
  format: Format,
) {
  return removalTakesBook(book, format)
    ? {
        title: `Delete “${book.title}”?`,
        message:
          "The book is only on this phone. It goes from your library with your place, bookmarks and highlights, and this can’t be undone.",
        action: "Delete",
      }
    : {
        title: `Remove ${format} from device`,
        message: `This will remove the downloaded ${format} files from your local device.`,
        action: "Remove",
      }
}
