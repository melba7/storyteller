// LOFI-FORK: the podcasts section's episode rows (see docs/POLISH-DESIGN.md, FORK.md).
//
// The distances of the one episode row, in points, as Apple Podcasts has them on Mo's iPhone Duo.
// The row draws with them, and so do the shapes that stand in its place while it loads.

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

/** A row in an order (Up Next, own playlists, Downloaded, Bookmarks): a cover and two lines. */
export const ORDER_ROW = {
  height: 56,
  picture: 48,
  gap: 12,
  /** From the words to the sign of the download before the dots or the grip. */
  beforeSign: 8,
  /** After it: in Up Next it then stands over the signs of the rows with text. */
  afterSign: 2,
} as const

/**
 * How many lines a title has in an order. At iOS's accessibility sizes one line holds about fifteen
 * letters, by which nobody can tell the episodes of one show apart, so the title gets a second one.
 */
export function orderTitleLines(fontScale: number): 1 | 2 {
  return fontScale > 1.5 ? 2 : 1
}

/** Where the words of a row in an order start, and so the line under it. */
export const ORDER_WORDS = ORDER_ROW.picture + ORDER_ROW.gap

/** The signs of a download, all of one size, and how thick the line of the ring is. */
export const DOWNLOAD = { size: 16, line: 2 } as const

/**
 * The dots, the grip or the bin at a row's end stand in a square of 44 for the finger, which reaches
 * this far past the row: what one sees ends where the row does, at the same place in every list.
 */
export const END_OUT = 12

/** How far a quiet ground behind a row goes past its words, and its corners. */
export const CHOSEN = { margin: 12, corner: 14 } as const
