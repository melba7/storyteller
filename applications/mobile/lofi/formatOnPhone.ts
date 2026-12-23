// LOFI-FORK: how the Home Screen widget's book can be played now (see FORK.md).
import { type BookWithRelations } from "@/database/books"

type Format = "readaloud" | "audiobook"

/**
 * What was `asked` for when it is on the phone, or else the other format: a readaloud that is
 * downloaded takes the place of the audiobook's files. Null when neither is there.
 */
export function formatOnPhone(
  book: Pick<BookWithRelations, Format> | null,
  asked: Format,
): Format | null {
  const other = asked === "readaloud" ? "audiobook" : "readaloud"
  const isHere = (format: Format) =>
    book?.[format]?.downloadStatus === "DOWNLOADED"
  return isHere(asked) ? asked : isHere(other) ? other : null
}
