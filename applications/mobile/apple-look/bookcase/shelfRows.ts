// LOFI-FORK: how the books of a shelf fill its rows (see docs/PLAN.md BS2, FORK.md).
import { type OrnamentKind } from "./bookcase"

/** The page edge that shows at a book's right, past its cover. */
export const PAGE_EDGE = 5
/** Between two things on a plank, and inside the plank at each end. */
export const ON_PLANK_GAP = 6
export const PLANK_INSIDE = 10
/** The plank itself, and the room between one row's plank and the next row's books. */
export const PLANK = 10
export const OVER_BOOKS = 18

/** A book's cover is about this wide on a phone; a wider window gets more of them, not wider ones. */
const BOOK_STEP = 74
const MOST_COVER = 92

/** An ornament's width, as a share of a cover's. */
const ORNAMENT_WIDTH: Record<OrnamentKind, number> = {
  plant: 0.78,
  candle: 0.48,
  globe: 0.74,
  stack: 1.08,
}

export interface ShelfSizes {
  cover: number
  /** How high the room over a plank is: the highest book with its top. */
  room: number
  row: number
}

/** The width of a cover for a bookcase `inner` wide, the room for its books, and a row's height. */
export function shelfSizes(inner: number, textShape: number): ShelfSizes {
  const usable = Math.max(0, inner - 2 * PLANK_INSIDE)
  const count = Math.max(3, Math.floor((usable + ON_PLANK_GAP) / BOOK_STEP))
  const cover = Math.min(
    MOST_COVER,
    Math.floor((usable - ON_PLANK_GAP * (count - 1)) / count) - PAGE_EDGE,
  )
  const room = Math.round(cover * textShape) + PAGE_EDGE
  return { cover, room, row: room + PLANK + OVER_BOOKS }
}

export function itemWidth(
  item: { type: "book" } | { type: "ornament"; kind: OrnamentKind },
  cover: number,
): number {
  return item.type === "book"
    ? cover + PAGE_EDGE
    : Math.round(cover * ORNAMENT_WIDTH[item.kind])
}

export interface PlacedItem {
  /** Its place in the shelf's list. */
  index: number
  row: number
  x: number
  width: number
}

/** Fills the rows from the left; a row takes what fits inside its plank. */
export function placeOnRows(
  widths: readonly number[],
  inner: number,
): PlacedItem[] {
  const end = inner - PLANK_INSIDE
  let row = 0
  let x = PLANK_INSIDE
  return widths.map((width, index) => {
    // Something that takes no room (what is being carried) never starts a row.
    if (width > 0 && x > PLANK_INSIDE && x + width > end) {
      row += 1
      x = PLANK_INSIDE
    }
    const placed = { index, row, x, width }
    if (width > 0) x += width + ON_PLANK_GAP
    return placed
  })
}

export function rowCount(placed: readonly PlacedItem[]): number {
  return placed.length ? (placed[placed.length - 1] as PlacedItem).row + 1 : 1
}

/**
 * Where something let go at `x` in row `row` goes: before the first thing of that row whose middle
 * is right of it, else after the row's last thing. Under the last row it goes at the end.
 */
export function dropIndex(
  placed: readonly PlacedItem[],
  row: number,
  x: number,
): number {
  const inRow = placed.filter((item) => item.row === row)
  if (!inRow.length) {
    const after = placed.filter((item) => item.row < row)
    return after.length ? placed.length : 0
  }
  const before = inRow.find((item) => item.x + item.width / 2 > x)
  return before
    ? before.index
    : (inRow[inRow.length - 1] as PlacedItem).index + 1
}
