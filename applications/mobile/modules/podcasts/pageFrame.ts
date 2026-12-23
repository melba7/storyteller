// LOFI-FORK: the podcasts section's page sizes (see FORK.md).
import { pageSide } from "@/apple-look/pageSides"

/** The least space kept at each side of a page, which lines shelves up with the page's text. */
export const GUTTER = 16

/** What a page's content is laid out with: each side's padding and the width to size from. */
export type PageFrame = {
  left: number
  right: number
  /**
   * The width the sizing helpers expect: the window's, less what the insets take beyond the
   * 16 pt gutters (the helpers subtract those 32 pt themselves). On a small iPhone it is the
   * window's own width.
   */
  width: number
}

/**
 * The page frame for a window width and its side safe-area insets. Each side is at least the
 * gutter (16 pt, or 20 on a big iPhone), or its inset when that is larger (a phone in landscape,
 * or the folded Duo's strip on the trailing edge). It follows the measured window, so it follows
 * a fold or unfold.
 */
export function pageFrame(
  windowWidth: number,
  insets: { left: number; right: number },
): PageFrame {
  const side = pageSide(windowWidth)
  const left = Math.max(side, insets.left)
  const right = Math.max(side, insets.right)
  return {
    left,
    right,
    width: Math.max(1, windowWidth - left - right + GUTTER * 2),
  }
}

/** The side of the window where a closed iPhone Duo has its strip of buttons, or null. */
export type StripSide = "leading" | "trailing" | null

/** How wide the tiles of a row fade out beside the strip. */
export const SHELF_FADE = 16

/**
 * The frame of a row that scrolls sideways: what it leaves free `outside` and what it pads its
 * tiles with `inside`. It runs from one side of the window to the other, but ends where a closed
 * iPhone Duo's strip of buttons begins: the tiles slid under the clock and the tabs there. They
 * fade out in the last 16 pt before it, so the row's first or last tile rests clear of those.
 */
export function shelfFrame(
  { left, right, width }: PageFrame,
  strip: StripSide,
) {
  const outside = {
    marginLeft: strip === "leading" ? left - SHELF_FADE : 0,
    marginRight: strip === "trailing" ? right - SHELF_FADE : 0,
  }
  return {
    width,
    outside,
    inside: {
      paddingLeft: left - outside.marginLeft,
      paddingRight: right - outside.marginRight,
    },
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

/** The columns of the category tiles: two on a phone, more as the window widens. */
export function categoryColumns(layoutWidth: number): number {
  return Math.max(2, Math.floor((layoutWidth - GUTTER * 2 + 12) / TILE_SLOT))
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

/** The side of a grid cell for a layout width and a column count, between the 16 pt gutters. */
export function gridCellSize(layoutWidth: number, columns: number): number {
  const room = layoutWidth - GUTTER * 2 - GRID_GAP * (columns - 1)
  return Math.max(1, Math.floor(room / columns))
}
