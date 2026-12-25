// LOFI-FORK: the podcasts section's episode rows (see FORK.md).
//
// A row swipes to the right for the first entry of its menu and to the left for the second: Play
// Next and Mark as Played, and in Up Next Download and Remove. A short swipe opens the button, as
// anywhere on iOS; pulled past the middle of the row, letting go does it.
import { type MenuFacts, type MenuItem, swipeItems } from "./episodeMenuModel"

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

export type RowSwipeAction = MenuItem & { side: SwipeSide }

/** The entry of the menu that goes to the left; every other one goes to the right. */
const TO_THE_LEFT = new Set(["played", "remove-queued"])

/** The row's swipes. An episode of a show that is not followed has no played mark. */
export function rowActions(
  facts: Pick<MenuFacts, "played" | "preview" | "upNext" | "download">,
): RowSwipeAction[] {
  return swipeItems(facts).map((item) => ({
    ...item,
    side: TO_THE_LEFT.has(item.id) ? "left" : "right",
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
