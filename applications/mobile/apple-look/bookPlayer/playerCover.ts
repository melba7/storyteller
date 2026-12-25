// LOFI-FORK: which cover the Books player shows, and its colours (see FORK.md).
import { useMemo } from "react"

import {
  type PlayerColors,
  playerColors,
} from "@/apple-look/player/playerColors"
import { useBookCoverColor } from "@/apple-look/useBookCoverColor"
import { useCoverColors } from "@/apple-look/useCoverColors"
import { type BookWithRelations } from "@/database/books"

/** The square one of the audio, or without it the one of the text, which is higher than wide. */
export function playerCover(
  book: Pick<
    BookWithRelations,
    | "audiobookCoverUrl"
    | "audioCoverSha256"
    | "ebookCoverUrl"
    | "textCoverSha256"
  >,
): { kind: "audio" | "text"; shape: number } {
  const audio = book.audiobookCoverUrl || book.audioCoverSha256
  const text = book.ebookCoverUrl || book.textCoverSha256
  return !audio && text
    ? { kind: "text", shape: 2 / 3 }
    : { kind: "audio", shape: 1 }
}

export function useBookPlayerColors(book: BookWithRelations): PlayerColors {
  const color = useBookCoverColor(book, playerCover(book).kind)
  const cover = useCoverColors(color ? book.uuid : null, color)
  return useMemo(() => playerColors(cover), [cover])
}
