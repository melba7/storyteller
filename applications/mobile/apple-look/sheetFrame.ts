// LOFI-FORK: the frame of the reader's sheets (see FORK.md).
//
// iOS shows no sheet on a phone on its side: the page fills the screen there, under the notch as
// well, and no pull closes it. The reader's sheets were as high as upright, with an empty band
// below, words behind the notch and no way out.

/** Under this height a wide window is a phone on its side. A closed iPhone Duo's is 466. */
const LOW_WINDOW = 500

/**
 * Under this height a wide window has too little room for a cover above a player's controls. An
 * open iPhone Duo's is 669: its sheet left the cover 150 pt.
 */
const SHORT_WINDOW = 720

/** As upstream's `readerFormSheetGrabberHeight`: the row of the grey bar. */
const BAR_ROW = 24
/** Room for a button that a finger can hit. */
const BUTTON_ROW = 48
/** The round Close with the title beside it: 16 from the corner, as iOS has it, and air below. */
const TITLE_ROW = 16 + 44 + 8

export function fillsScreen(window: {
  width: number
  height: number
}): boolean {
  return window.width > window.height && window.height < LOW_WINDOW
}

/**
 * Whether the cover of both players stands beside the controls: a phone on its side and an open
 * iPhone Duo. It goes by the window, because iOS makes the Duo's sheet as high as the page behind
 * it lets it: 587 pt over a page with a bar at the top, 661 over one with the bar at the side.
 */
export function coverBeside(window: {
  width: number
  height: number
}): boolean {
  return window.width > window.height && window.height < SHORT_WINDOW
}

/** Clear of the camera of a phone on its side and of a closed iPhone Duo's strip. */
export function clearSides(insets: { left: number; right: number }, least = 0) {
  return {
    paddingLeft: Math.max(insets.left, least),
    paddingRight: Math.max(insets.right, least),
  }
}

/** The same around rows that keep `own` at their sides by themselves. */
export function clearAround(
  insets: { left: number; right: number },
  own: number,
) {
  return clearSides({ left: insets.left - own, right: insets.right - own })
}

/**
 * `height` is the sheet's own, or undefined for one that is as high as what is in it. `titled` for a
 * sheet with its title in the row at the top.
 */
export function sheetFrame<Height extends number | undefined>({
  window,
  insets,
  height,
  titled = false,
}: {
  window: { width: number; height: number }
  insets: { left: number; right: number }
  height: Height
  titled?: boolean
}) {
  return fillsScreen(window)
    ? {
        full: true,
        height: window.height,
        /** The row at the top, for what is below it. */
        top: titled ? TITLE_ROW : BUTTON_ROW,
        sides: clearSides(insets),
      }
    : {
        full: false,
        height,
        top: titled ? TITLE_ROW : BAR_ROW,
        sides: null,
      }
}
