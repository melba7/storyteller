// LOFI-FORK: which files of a book are removed (see FORK.md).
import { type BookshelfState } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

type Format = NonNullable<BookshelfState["currentlyPlayingFormat"]>

/**
 * Whether the book that plays loses the files it plays from. Its audiobook plays on when only its
 * ebook is removed, or the other way round.
 */
export function takesWhatPlays(
  {
    bookUuid,
    format,
    deleteRecord = false,
  }: { bookUuid: UUID; format?: Format; deleteRecord?: boolean },
  playing: Pick<
    BookshelfState,
    "currentlyPlayingBookUuid" | "currentlyPlayingFormat"
  >,
): boolean {
  if (bookUuid !== playing.currentlyPlayingBookUuid) return false
  const goesWhole = deleteRecord || format === undefined
  return goesWhole || format === playing.currentlyPlayingFormat
}
