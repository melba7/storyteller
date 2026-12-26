// LOFI-FORK: the frame of the reader's sheets (see FORK.md).
//
// iOS shows no sheet on a phone on its side: the page fills the screen there, under the notch as
// well, and no pull closes it. The reader's sheets were as high as upright, with an empty band
// below, words behind the notch and no way out.

import { WIDE_FROM } from "@/modules/podcasts/pageFrame"

/** Under this height a wide window is a phone on its side. A closed iPhone Duo's is 466. */
const LOW_WINDOW = 500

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
 * Whether iOS gives a page's search field a row of its own under the title. On a wide window the
 * field stands beside it.
 */
export function fieldUnderTitle(window: {
  width: number
  height: number
}): boolean {
  return window.width < WIDE_FROM || fillsScreen(window)
}

/** The row of iOS's search field under a title: the field's 48 and the air below it. */
export const FIELD_ROW = 58

/**
 * How far over the beginning of a page the row lies that its title is drawn in: 0, or the height of
 * iOS's search field between them. Null where iOS draws the title itself: without a strip, and over
 * a field. There iOS begins where a strip at the leading edge ends, 20 points before all else on the
 * page, so beside such a strip the page draws it as well.
 */
export function titleOver({
  strip,
  search,
  window,
}: {
  strip: "leading" | "trailing" | null
  /** The page has iOS's search field. */
  search: boolean
  window: { width: number; height: number }
}): number | null {
  if (strip === null) return null
  if (!search || !fieldUnderTitle(window)) return 0
  return strip === "leading" ? FIELD_ROW : null
}

/** Clear of the camera of a phone on its side and of a closed iPhone Duo's strip. */
export function clearSides(insets: { left: number; right: number }, least = 0) {
  return {
    paddingLeft: Math.max(insets.left, least),
    paddingRight: Math.max(insets.right, least),
  }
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
