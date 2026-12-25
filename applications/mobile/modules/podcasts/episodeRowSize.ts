// LOFI-FORK: the podcasts section's episode rows (see docs/POLISH-DESIGN.md, FORK.md).
//
// The distances of the one episode row, in points, as Apple Podcasts has them on Mo's iPhone Duo.
// The row draws with them, and so do the shapes that stand in its place while it loads.
import { BUTTON } from "@/apple-look/look"

/** A row with text: the date, the title and the text, a picture at the right, the pill below. */
export const TEXT_ROW = {
  /** From the line above to the date. */
  above: 17.5,
  /** From the text to the pill. */
  overPill: 10,
  /** From the pill to the line below. */
  below: 12,
  picture: 90,
  /** The picture starts this much under the date's top. */
  pictureDown: 5.5,
  /** Between the words and the picture. */
  gap: 12,
  /** How many lines the title and the text have together. */
  lines: 4,
} as const

/** A row in an order (Up Next, own playlists, Downloaded, Bookmarks): a cover, a title and a line. */
export const ORDER_ROW = {
  /** With a title on one line. A longer title makes its row higher (see `orderRowRoom`). */
  height: 56,
  picture: 48,
  gap: 12,
} as const

/**
 * How many lines a title may have in an order: two, by which one tells the episodes of a show
 * apart. At iOS's accessibility sizes a line holds about fifteen letters, so it may have three.
 */
export function orderTitleLines(fontScale: number): 2 | 3 {
  return fontScale > 1.5 ? 3 : 2
}

/** Where the words of a row in an order start, and so the line under it. */
export const ORDER_WORDS = ORDER_ROW.picture + ORDER_ROW.gap

/**
 * The signs of a download, all of one size, and how thick the line of the ring is. At the end of the
 * grey line of a row in an order they are small, this far after its words.
 */
export const DOWNLOAD = {
  size: 16,
  line: 2,
  inLine: 13,
  afterWords: 5,
} as const

/**
 * The dots, the grip or the bin at a row's end stand in a square of 44 for the finger, which reaches
 * this far past the row: what one sees ends where the row does, at the same place in every list.
 */
export const END_OUT = 12

/**
 * From the end of a row's words to the end of the row: the dots, the grip or the bin. The symbol
 * stands in the middle of its square, which keeps 12 free before it.
 */
export const ROW_END = BUTTON.touch - END_OUT

/** How far a quiet ground behind a row goes past its words, and its corners. */
export const CHOSEN = { margin: 12, corner: 14 } as const
