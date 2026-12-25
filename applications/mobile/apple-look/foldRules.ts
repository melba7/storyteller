// LOFI-FORK: where the fold of an open iPhone Duo lies, and the two halves beside it (see
// docs/POLISH-DESIGN.md, FORK.md). Pure, so it is tested without a phone.
//
// The window says whether there is a fold, never the kind of phone: in Split View the app has one
// half of the glass, and there is no fold in it.
import { pageSide } from "./pageSides"

/** A page's size, and how much of it iOS keeps for itself at the left and at the right. */
export interface Room {
  width: number
  height: number
  left: number
  right: number
  /** What the page keeps free beside that. Without it, the window says so. */
  side?: number
  /** Which half of the open phone this is. Without it, the whole window. */
  half?: "left" | "right"
}

/** From this width on (and this height, or the page is a phone on its side) a page has two halves. */
const HALVES_FROM = { width: 800, height: 600 } as const

/** What a page keeps free at its sides on the open phone. */
export const WIDE_SIDE = 36

/**
 * How wide the strip is in which an iPhone Duo keeps the clock, a page's buttons and the tabs.
 * iOS counts it as safe area where the clock or the camera stands in it. In the left half of Split
 * View neither does, and only the bars know that they have to stay beside it.
 */
export const STRIP = 84

/** What iOS keeps at both sides, with the strip that only its bars know of. */
export function besideStrip(
  { left, right }: Pick<Room, "left" | "right">,
  strip: "leading" | "trailing" | null,
): Pick<Room, "left" | "right"> {
  return { left: strip === "leading" ? Math.max(left, STRIP) : left, right }
}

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

/** What a page keeps free at its sides, beside what iOS keeps for itself. */
export function sideOf(room: Room): number {
  return (
    room.side ??
    (standingFold(room) === null ? pageSide(room.width) : WIDE_SIDE)
  )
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
      half: "left",
    },
    right: {
      width: window.width,
      height: window.height,
      left: fold,
      right: window.right,
      side: WIDE_SIDE,
      half: "right",
    },
  }
}

/** Between these two angles of the hinge the glass is bent enough to keep things off the fold. */
const BENT_FROM = 30
const BENT_TO = 165
/** So many degrees past either of them before it counts, so that a hand that trembles moves nothing. */
const LEEWAY = 3

/** Whether the phone is half folded at this angle, 180 being flat. `was` is the last answer. */
export function halfFolded(angle: number | null, was: boolean): boolean {
  if (angle === null) return false
  const more = was ? LEEWAY : -LEEWAY
  return angle > BENT_FROM - more && angle < BENT_TO + more
}
