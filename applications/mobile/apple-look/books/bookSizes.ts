// LOFI-FORK: how large a book's covers are (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { type BookWithRelations } from "@/database/books"

/** A book's cover is three high for two wide, an audiobook's is a square. */
const TEXT_SHAPE = 3 / 2

export type CoverKind = "text" | "audio"

/** The text's cover where the book has a text, else the audiobook's. */
export function coverKind(
  book: Pick<BookWithRelations, "ebook" | "readaloud">,
): CoverKind {
  return book.ebook || book.readaloud ? "text" : "audio"
}

export function coverHeight(width: number, kind: CoverKind): number {
  return kind === "text" ? Math.round(width * TEXT_SHAPE) : width
}

/**
 * The room for the covers of one row, so that all of them stand on one line: as high as its highest
 * cover. A row of audiobooks alone has no empty room over it.
 */
export function rowOfCovers(
  books: readonly Parameters<typeof coverKind>[0][],
  width: number,
): number {
  return Math.max(
    width,
    ...books.map((book) => coverHeight(width, coverKind(book))),
  )
}

/** The Continue card: what it keeps free inside, and what lies between the cover and the words. */
export const CARD = { padding: 16, gap: 14 } as const

/** The cover on a card this wide: larger in the open phone's half, where there is room for it. */
export function cardCover(room: number): number {
  return Math.round(Math.min(120, Math.max(88, room * 0.29)))
}

/** How high that card is, at the normal text size. */
export function cardHeight(room: number): number {
  return CARD.padding * 2 + coverHeight(cardCover(room), "text")
}
