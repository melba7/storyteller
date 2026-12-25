// LOFI-FORK: the colours that a book's page and card take from its cover (see FORK.md).
import { useBookCoverColor } from "@/apple-look/useBookCoverColor"
import { type CoverColors, useCoverColors } from "@/apple-look/useCoverColors"
import { type BookWithRelations } from "@/database/books"

import { coverKind } from "./bookSizes"

/** Null until the cover that is shown has been read, and for a book without one. */
export function useBookColors(book: BookWithRelations): CoverColors | null {
  const color = useBookCoverColor(book, coverKind(book))
  return useCoverColors(color ? book.uuid : null, color)
}
