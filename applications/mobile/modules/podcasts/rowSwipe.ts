// LOFI-FORK: the podcasts section's episode rows (see FORK.md).
//
// A row swipes to the right for the first entry of its menu and to the left for the second: Play
// Next and Mark as Played, in Up Next Download and Remove, in a playlist Play Next and Remove, in
// Downloaded Play Next and Remove Download. A short swipe opens the button, as anywhere on iOS; pulled past the middle of the row, letting go
// does it.
import { type MenuItem, type MenuLayout } from "./episodeMenuModel"

/** The round button of a swipe, and what the row gives way for it: the button and its gap. */
export const SWIPE_BUTTON = 48
export const SWIPE_BUTTON_WIDTH = 64

/** The side a row is pulled to. */
export type SwipeSide = "right" | "left"

/** How far a row must be pulled so that letting go does the action without a tap. */
export function fullSwipeDistance(rowWidth: number): number {
  "worklet"
  return Math.max(SWIPE_BUTTON_WIDTH * 1.5, rowWidth / 2)
}

/** Which action letting go does now, for a row pulled `translation` to the right (minus: left). */
export function swipedSide(
  translation: number,
  rowWidth: number,
): SwipeSide | null {
  "worklet"
  if (rowWidth <= 0 || Math.abs(translation) < fullSwipeDistance(rowWidth)) {
    return null
  }
  return translation > 0 ? "right" : "left"
}

/**
 * Whether a button has to say how its pull stands. `before` is null at its first look: a button
 * that is first drawn when the pull is already past the middle says so too, or letting go there
 * would only open the row.
 */
export function fullChanged(full: boolean, before: boolean | null): boolean {
  "worklet"
  return full !== (before ?? false)
}

export type RowSwipeAction = MenuItem & { side: SwipeSide }

/** Goes to the left also when it is the only one. */
const TO_THE_LEFT = "remove-queued"

/** The swipes of a row with this menu: what the menu starts with, the second one to the left. */
export function rowActions({ top }: Pick<MenuLayout, "top">): RowSwipeAction[] {
  return top.map((item, index) => ({
    ...item,
    side: index > 0 || item.id === TO_THE_LEFT ? "left" : "right",
  }))
}

/** Knows the one row whose button is out, so that opening another row closes it. */
export function createOpenRow() {
  let closeOpen: (() => void) | null = null
  return {
    opened(close: () => void) {
      if (closeOpen !== null && closeOpen !== close) closeOpen()
      closeOpen = close
    },
    closed(close: () => void) {
      if (closeOpen === close) closeOpen = null
    },
    /** Closes the open row, if there is one. */
    close() {
      closeOpen?.()
    },
  }
}
