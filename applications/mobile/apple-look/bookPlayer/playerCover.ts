// LOFI-FORK: which cover the Books player shows, and its colours (see FORK.md).
import { useMemo } from "react"

import {
  type PlayerColors,
  playerColors,
} from "@/apple-look/player/playerColors"
import { useBookCoverColor } from "@/apple-look/useBookCoverColor"
import { useCoverColors } from "@/apple-look/useCoverColors"
import { type BookWithRelations } from "@/database/books"

/**
 * The same cover as on the book's page: a book with a text has a book's cover, two wide and three
 * high, and one that is only heard a square one. Where that one is missing it is the other.
 */
export function playerCover(
  book: Pick<
    BookWithRelations,
    | "ebook"
    | "readaloud"
    | "audiobookCoverUrl"
    | "audioCoverSha256"
    | "ebookCoverUrl"
    | "textCoverSha256"
  >,
): { kind: "audio" | "text"; shape: number } {
  const text = book.ebookCoverUrl || book.textCoverSha256
  const audio = book.audiobookCoverUrl || book.audioCoverSha256
  const hasText = Boolean(book.ebook || book.readaloud)
  return (hasText && (text || !audio)) || (!audio && text)
    ? { kind: "text", shape: 2 / 3 }
    : { kind: "audio", shape: 1 }
}

export function useBookPlayerColors(book: BookWithRelations): PlayerColors {
  const color = useBookCoverColor(book, playerCover(book).kind)
  const cover = useCoverColors(color ? book.uuid : null, color)
  return useMemo(() => playerColors(cover), [cover])
}
