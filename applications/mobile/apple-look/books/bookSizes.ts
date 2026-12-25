// LOFI-FORK: how large a book's covers are (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { type Room, WIDE_SIDE } from "@/apple-look/foldRules"
import { BUTTON, SPACE } from "@/apple-look/look"
import { PLAY_LINE, shelfTile } from "@/apple-look/tileRules"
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

/** How far the words under a cover grow with iOS's text size. */
export const TILE_MOST = 1.4
/** A line of them at the normal size (`coverName` and `caption` in apple-look/type.ts). */
const TILE_LINE = 17.88

/**
 * How high the words under a cover are, with the air over them: two lines for the title and the
 * quiet one, which is higher and stands first where it has a button at its end. Every tile keeps this
 * room, also with a short title. So all rows of a grid are level, and a shelf does not grow when a
 * longer title comes in from the side.
 */
export function underCover(fontScale: number, button = false): number {
  const line = TILE_LINE * Math.min(TILE_MOST, fontScale)
  const quiet = button ? PLAY_LINE.height + PLAY_LINE.title : line
  return SPACE.underCover + quiet + 2 * line
}

/** The Continue card: what it keeps free inside, beside its cover, and between its two buttons. */
export const CARD = {
  padding: SPACE.insideCard,
  gap: SPACE.besidePicture,
  between: 8,
} as const

/**
 * The books beside the card on the open phone. The cover is as high as the words of a row can be, so
 * that three rows are as high as the card and equally far apart, whatever their titles are.
 */
export const CARD_ROWS = { side: WIDE_SIDE, cover: 44, gap: 10 } as const

/**
 * How wide the card's cover is: as the covers on the shelves under it, whatever the window is.
 * `window` is the whole one, also where the card stands in its left half. Very large text makes the
 * shelves' covers larger. The card's stays, or its words would have no room beside it.
 */
export function cardCover(window: Room, bent: boolean): number {
  return shelfTile("book", window, { bigWords: false, bent }).width
}

export interface CardPlan {
  /** The cover's width. */
  cover: number
  /** How high it is, and the least that stands beside it. */
  inner: number
  /** The main pill's width: what the other button leaves of the words' column. */
  pill: number
}

/**
 * How a card that is `room` wide is laid out, with the cover of a text `tile` wide. An audiobook's
 * square is as high as that. All of it is counted here and nothing left to the page: a pill that
 * once had its own width kept it when the phone was closed, and pushed the button beside it out of
 * the card.
 */
export function cardPlan(
  room: number,
  tile: number,
  { kind = "text", buttons = 2 }: { kind?: CoverKind; buttons?: 1 | 2 } = {},
): CardPlan {
  const inner = coverHeight(tile, "text")
  const cover = kind === "text" ? tile : inner
  const column = room - 2 * CARD.padding - cover - CARD.gap
  const beside = buttons === 2 ? CARD.between + BUTTON.height : 0
  const pill = Math.min(BUTTON.pillWidth, column - beside)
  return { cover, inner, pill: Math.max(1, pill) }
}

/** How high that card is, at the normal text size. */
export function cardHeight(tile: number): number {
  return 2 * CARD.padding + coverHeight(tile, "text")
}
