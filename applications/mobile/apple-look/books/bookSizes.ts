// LOFI-FORK: how large a book's covers are (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { WIDE_SIDE } from "@/apple-look/foldRules"
import { BUTTON, SPACE } from "@/apple-look/look"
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
 * How high the words under a cover are, with the air over them: the title and the quiet line, one
 * line each, also where the second one is empty. So every row of a grid ends on one line.
 */
export function underCover(fontScale: number): number {
  return SPACE.underCover + 2 * TILE_LINE * Math.min(TILE_MOST, fontScale)
}

/** The Continue card: what it keeps free inside, and what lies between the cover and the words. */
export const CARD = { padding: 16, gap: 14 } as const

/**
 * The books beside the card on the open phone. The cover is as high as the words of a row can be, so
 * that three rows are as high as the card and equally far apart, whatever their titles are.
 */
export const CARD_ROWS = { side: WIDE_SIDE, cover: 44, gap: 10 } as const

/** From this width on cover, words and buttons stand in one line. */
const IN_LINE_FROM = 480
/** How high they are there, in a low window and in any other. */
const LOW = 108
const HIGH = 132
/** The pill at the end of that line, and what lies before it. */
const IN_LINE_PILL = 148
export const BEFORE_BUTTONS = 20

export interface CardPlan {
  /** The buttons stand at the end of the line. On a narrow card they stand under the words. */
  inLine: boolean
  /** How high the cover is, and the least that stands beside it. */
  inner: number
  /** The cover's width. */
  cover: number
  /** The pill's width: what the other button leaves of the words' column. */
  pill: number
}

/**
 * How a card of this width is laid out. All of it is counted here and nothing left to the page: a
 * pill that once had its own width kept it when the phone was closed, and pushed the button beside
 * it out of the card.
 */
export function cardPlan(
  room: number,
  {
    kind = "text",
    buttons = 2,
    low = false,
  }: { kind?: CoverKind; buttons?: 1 | 2; low?: boolean } = {},
): CardPlan {
  const inLine = room >= IN_LINE_FROM
  const inner = inLine
    ? low
      ? LOW
      : HIGH
    : 3 * Math.floor(Math.min(180, Math.max(132, room * 0.45)) / 3)
  const cover = kind === "text" ? inner / TEXT_SHAPE : inner
  const column = room - 2 * CARD.padding - cover - CARD.gap
  const beside = buttons === 2 ? BUTTON.between + BUTTON.height : 0
  return {
    inLine,
    inner,
    cover,
    pill: inLine ? IN_LINE_PILL : Math.max(1, column - beside),
  }
}

/** How high that card is, at the normal text size. */
export function cardHeight(room: number, low = false): number {
  return 2 * CARD.padding + cardPlan(room, { low }).inner
}
