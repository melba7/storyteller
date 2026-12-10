// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
//
// The sizes of the transcript page, which takes over the whole display: a centred reading
// column (680 points, and wider with large text, up to 884), the safe areas around it, and the
// height of the transport bar at the bottom. Pure, and based only on measured sizes, so it holds
// on any phone, turned, and on the iPhone Duo folded or open (the open Duo is one screen, with no
// gap).

/** The widest the reading column gets at the normal text size (text size 1), in points. */
export const COLUMN_WIDTH = 680
/**
 * The column is wider than 680 points with large text, on purpose: its widest is 680 times the
 * text size, so a line of larger letters holds about as many letters as before. It stops
 * growing at text size 1.3 (884 points). Past that the column stays 884 points wide at most, and
 * the lines get fewer letters.
 */
const MAX_TEXT_GROWTH = 1.3
/** A column narrower than this many points has too little room for a search row on one line. */
const NARROW_COLUMN = 420
/** The least room kept free left and right of the column, even where there is no inset. */
export const MIN_SIDE = 16
/** The gap between the status bar and the top row. */
const TOP_GAP = 8
/** The least room under the bar where there is no home indicator. */
const MIN_BOTTOM = 8
/** The bar's height on a short screen (a phone turned, the folded Duo turned), and otherwise. */
export const SHORT_BAR = 52
export const TALL_BAR = 64
/** A screen under this many points high is a short one. */
const SHORT_SCREEN = 500

export type TranscriptFrame = {
  /** The width of the lines of text. */
  columnWidth: number
  /** The space left and right of the column: the safe-area inset, plus half the room left over. */
  padLeft: number
  padRight: number
  /** The height of the bar with skip back, play or pause and skip forward. */
  barHeight: number
  /** Under the status bar (the notch or the Dynamic Island). */
  padTop: number
  /** Above the home indicator. */
  padBottom: number
  /** The search row's counter and arrows go on a second line under the field (see below). */
  searchOnTwoLines: boolean
}

/**
 * Whether the search row puts the match counter and the two arrows on a second line under the
 * field. On one line they take about 280 points beside the Close button, which leaves the field
 * too narrow in a column under 420 points (an upright phone), and large text widens them
 * further, so text larger than 1.3 times also makes two lines. A size that is not a number
 * above zero counts as 1.
 */
export function searchOnTwoLines(input: {
  columnWidth: number
  fontScale: number
}): boolean {
  const scale = textScale(input.fontScale)
  return input.columnWidth < NARROW_COLUMN || scale > MAX_TEXT_GROWTH
}

/** The text size as a number above zero, else 1. */
function textScale(fontScale: number): number {
  return Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1
}

/**
 * The page's sizes for the room it has. The column is 680 points at the normal text size and
 * 680 times the text size with large text, up to 1.3 times (884 points), and never wider than
 * the room between the safe areas. A size that is not a number above zero counts as 1.
 */
export function transcriptFrame(input: {
  width: number
  height: number
  insets: { top: number; bottom: number; left: number; right: number }
  fontScale: number
}): TranscriptFrame {
  const { width, height, insets } = input
  const scale = textScale(input.fontScale)
  const left = Math.max(insets.left, MIN_SIDE)
  const right = Math.max(insets.right, MIN_SIDE)
  const room = Math.max(0, width - left - right)
  const columnWidth = Math.min(
    COLUMN_WIDTH * Math.min(MAX_TEXT_GROWTH, scale),
    room,
  )
  // An odd point left over goes to the right, so the three parts still add up to the width.
  const spare = room - columnWidth
  const halfSpare = Math.floor(spare / 2)
  return {
    columnWidth,
    padLeft: left + halfSpare,
    padRight: right + (spare - halfSpare),
    barHeight: height < SHORT_SCREEN ? SHORT_BAR : TALL_BAR,
    padTop: insets.top + TOP_GAP,
    padBottom: Math.max(insets.bottom, MIN_BOTTOM),
    searchOnTwoLines: searchOnTwoLines({ columnWidth, fontScale: scale }),
  }
}
