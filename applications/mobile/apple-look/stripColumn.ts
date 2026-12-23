// LOFI-FORK: a page's own buttons in a closed iPhone Duo's strip (see FORK.md).
//
// The reader and the players draw their buttons into the strip themselves, and such buttons do not
// know the camera, as iOS's own do. On a closed iPhone Duo on its side the strip is only 466 pt
// high, and the camera is at one end of it: the way back lay under it, or off the screen.
import { fillsScreen } from "./sheetFrame"

/** Below the camera, which ends 66 pt from the edge. */
const BELOW_CAMERA = 74
/** From the edge where the camera is at the strip's other end. The reader's column needs 376 pt. */
const FROM_EDGE = 16
/** A round button: 44 pt, the smallest touch target. */
const BUTTON = 44

type Size = { width: number; height: number }

/**
 * Where a column of buttons stands on a phone that lies, or null for its place on one that stands.
 * With the strip at the left the camera is at its top, and with the strip at the right at its
 * bottom.
 */
export function stripColumn(
  window: Size,
  strip: "leading" | "trailing" | null,
) {
  if (!fillsScreen(window)) return null
  return {
    justifyContent: "flex-start" as const,
    paddingTop: strip === "leading" ? BELOW_CAMERA : FROM_EDGE,
    paddingBottom: 0,
  }
}

/** The place of a page's only button there, or null on a phone without a strip or that stands. */
export function stripButton(
  window: Size,
  strip: "leading" | "trailing" | null,
  insets: { left: number; right: number },
) {
  const top = stripColumn(window, strip)?.paddingTop
  if (strip === null || top === undefined) return null
  const middle = (inset: number) => Math.max(0, (inset - BUTTON) / 2)
  return strip === "leading"
    ? { top, left: middle(insets.left) }
    : { top, right: middle(insets.right) }
}
