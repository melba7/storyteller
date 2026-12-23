// LOFI-FORK: the podcasts section's episode rows (see FORK.md).
//
// An episode's row swipes to the right for Play Next and to the left for Played. A short swipe
// opens the button, as anywhere on iOS; pulled past the middle of the row, letting go does it.

/** How wide a swipe's button is. */
export const SWIPE_BUTTON_WIDTH = 80

export type SwipeSide = "next" | "played"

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
  return translation > 0 ? "next" : "played"
}

export type RowSwipeAction = {
  name: SwipeSide
  /** The words on the button. */
  title: string
  /** The words VoiceOver offers for the row. */
  spoken: string
}

/** The row's actions. An episode of a show that is not followed has no played mark. */
export function rowActions({
  played,
  preview,
}: {
  played: boolean
  preview: boolean
}): RowSwipeAction[] {
  const next: RowSwipeAction = {
    name: "next",
    title: "Play Next",
    spoken: "Play Next",
  }
  if (preview) return [next]
  return [
    next,
    {
      name: "played",
      title: played ? "Unplayed" : "Played",
      spoken: played ? "Mark as Unplayed" : "Mark as Played",
    },
  ]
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
