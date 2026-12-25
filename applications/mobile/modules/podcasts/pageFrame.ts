// LOFI-FORK: the podcasts section's page sizes (see FORK.md).
import { type Room, sideOf } from "@/apple-look/foldRules"
import { tileGap } from "@/apple-look/tileRules"

/** The least space kept at each side of a page, which lines shelves up with the page's text. */
export const GUTTER = 16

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

/** The most a show page's header picture measures. */
export const SHOW_HEADER_MAX = 430

/**
 * The side of a show page's square header picture: the window's width, but at most 430 and at
 * most 60% of the window's height, so a landscape phone, an iPad or an open Duo gets a header
 * that leaves room for the episodes. A portrait phone gets its full width, as before.
 */
export function showHeaderSide(windowWidth: number, windowHeight: number) {
  return Math.max(
    1,
    Math.min(windowWidth, SHOW_HEADER_MAX, Math.round(windowHeight * 0.6)),
  )
}

/**
 * What the buttons on a show page's header picture leave free at the window's sides. They stand in
 * the middle of the part of the picture that nothing covers (the closed Duo's strip does), but may
 * be wider than the picture: on a phone on its side "Latest Episode" was squeezed into it.
 */
export function showHeaderButtons(
  windowWidth: number,
  side: number,
  insets: { left: number; right: number },
): { left: number; right: number } {
  const beside = (windowWidth - side) / 2
  const covered = (inset: number) => Math.max(0, inset - beside)
  const shift = covered(insets.left) - covered(insets.right)
  const right = Math.max(insets.right, insets.left - shift)
  return { left: right + shift, right }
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

/** The most an Up Next card measures across. */
export const UP_NEXT_MAX = 300

/** The least height an Up Next card is cut down to: its words and buttons need about this. */
const UP_NEXT_MIN_HEIGHT = 300

/**
 * An Up Next card for a layout width: two thirds across, a third taller than wide, up to 300
 * wide. With the window's height, a card is at most about half of it (but never under 300
 * tall), so on a short window the card's buttons stay above the mini player and tab bar.
 */
export function upNextCardSize(layoutWidth: number, windowHeight = Infinity) {
  let width = Math.min(UP_NEXT_MAX, Math.round(layoutWidth * 0.66))
  let height = Math.round(width * 1.34)
  const cap = Math.max(Math.round(windowHeight * 0.52), UP_NEXT_MIN_HEIGHT)
  if (height > cap) {
    height = cap
    width = Math.round(cap / 1.34)
  }
  return { width, height }
}

/** A category tile's width with its 12 pt gap: how many fit across at about 180 pt each. */
const TILE_SLOT = 192

/** The columns of the category tiles: two on a phone, more as the content widens. */
export function categoryColumns(contentWidth: number): number {
  return Math.max(2, Math.floor((contentWidth + 12) / TILE_SLOT))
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

/** The space between the cells of a grid. */
export const GRID_GAP = 12

/** The side of a grid cell for the content's width and a column count. */
export function gridCellSize(contentWidth: number, columns: number): number {
  const room = contentWidth - GRID_GAP * (columns - 1)
  return Math.max(1, Math.floor(room / columns))
}
