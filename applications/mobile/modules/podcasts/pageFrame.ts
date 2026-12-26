// LOFI-FORK: the podcasts section's page sizes (see FORK.md).
import { type Room, sideOf } from "@/apple-look/foldRules"
import { tileGap } from "@/apple-look/tileRules"

/** What a page's content is laid out with. */
export type PageFrame = {
  /** What a page or a list pads its content with, the strip counted in. */
  left: number
  right: number
  /** The width that the content has between them. */
  width: number
  /** Between two tiles. */
  gap: number
}

/**
 * The page frame for a page's room: 16 pt at each side, 20 on a big iPhone and 36 on the open
 * iPhone Duo, beside what iOS keeps for the notch or for the strip of buttons. It follows the
 * measured room, so it follows a fold, a turn and a half of the page.
 */
export function pageFrame(room: Room): PageFrame {
  const side = sideOf(room)
  const left = room.left + side
  const right = room.right + side
  return {
    left,
    right,
    width: Math.max(1, room.width - left - right),
    gap: tileGap(room),
  }
}

/** What a row that scrolls sideways leaves free `outside`, and what it pads its tiles with `inside`. */
export type ShelfFrame = {
  width: number
  outside: { marginLeft: number; marginRight: number }
  inside: { paddingLeft: number; paddingRight: number }
}

/**
 * The frame of a row that scrolls sideways. It runs from one edge of the glass to the other, under
 * the strip of an iPhone Duo as well, and its first and last tile rest where the page's text begins
 * and ends. In the right half of an open page it begins at the fold.
 */
export function shelfFrame(room: Room): ShelfFrame {
  const { left, right, width } = pageFrame(room)
  const marginLeft = room.half === "right" ? room.left : 0
  return {
    width,
    outside: { marginLeft, marginRight: 0 },
    inside: { paddingLeft: left - marginLeft, paddingRight: right },
  }
}

/** The height of the bar at the top, and the width of the window it was seen in. */
export type BarHeight = { height: number; width: number }

/**
 * The bar's height that a page under the bar is laid out with. A closed iPhone Duo slides the bar
 * away while a list is scrolled, and a page that followed it would move under the finger. So it
 * follows only while the list rests at its top, or when the window changes (a turn, a fold).
 */
export function restingBar(
  kept: BarHeight,
  now: BarHeight,
  scrolledAway: boolean,
): BarHeight {
  if (scrolledAway && now.width === kept.width) return kept
  return now.height === kept.height && now.width === kept.width ? kept : now
}

/** From this window width on, the grids of shows hold twice their usual columns. */
export const WIDE_FROM = 600

/** A grid's columns: its usual count, doubled on a wide window. */
export function gridColumns(base: number, layoutWidth: number): number {
  return layoutWidth >= WIDE_FROM && base > 1 ? base * 2 : base
}

/**
 * Splits a list into rows of `size` (the last may be shorter). The grids render these rows
 * as one-column list items, so a change of columns never remounts the list.
 */
export function chunkRows<T>(items: readonly T[], size: number): T[][] {
  const step = Math.max(1, Math.floor(size))
  const rows: T[][] = []
  for (let i = 0; i < items.length; i += step) {
    rows.push(items.slice(i, i + step))
  }
  return rows
}
