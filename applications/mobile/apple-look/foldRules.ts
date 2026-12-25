// LOFI-FORK: where the fold of an open iPhone Duo lies, and the two halves beside it (see
// docs/POLISH-DESIGN.md, FORK.md). Pure, so it is tested without a phone.
//
// The window says whether there is a fold, never the kind of phone: in Split View the app has one
// half of the glass, and there is no fold in it.

/** A page's size, and how much of it iOS keeps for itself at the left and at the right. */
export interface Room {
  width: number
  height: number
  left: number
  right: number
  /** What the page keeps free beside that. Without it, the window's width says so. */
  side?: number
}

/** From this width on (and this height, or the page is a phone on its side) a page has two halves. */
const HALVES_FROM = { width: 800, height: 600 } as const

/** What a page keeps free at its sides on the open phone. */
export const WIDE_SIDE = 36

/**
 * Where the fold stands when the phone is open and the fold runs from top to bottom: half the
 * window's width. Null in every other window.
 */
export function standingFold({
  width,
  height,
}: Pick<Room, "width" | "height">) {
  return width >= HALVES_FROM.width &&
    height >= HALVES_FROM.height &&
    width > height
    ? width / 2
    : null
}

/** Where the fold lies when the open phone is held upright: half the window's height. */
export function lyingFold({ width, height }: Pick<Room, "width" | "height">) {
  return height >= HALVES_FROM.width &&
    width >= HALVES_FROM.height &&
    height > width
    ? height / 2
    : null
}

/**
 * The rooms of the two halves. The right one keeps the window's whole width with the left half
 * taken off as an inset, so that a list stays the page's first view, as wide as the window, and
 * only its content moves to the right (iOS's bars need the list to be the first view).
 */
export function halvesOf(
  window: Room,
  fold: number,
): { left: Room; right: Room } {
  return {
    left: {
      width: fold,
      height: window.height,
      left: window.left,
      right: 0,
      side: WIDE_SIDE,
    },
    right: {
      width: window.width,
      height: window.height,
      left: fold,
      right: window.right,
      side: WIDE_SIDE,
    },
  }
}
