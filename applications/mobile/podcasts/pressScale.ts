// LOFI-FORK: how far a pressed tile or row gives way (see FORK.md).

/** A tile, card or button, or a row as wide as the page. */
export type PressSize = "tile" | "row"

// A full-width row moves far more points at the same scale, so it shrinks less.
const PRESSED_SCALE: Record<PressSize, number> = { tile: 0.95, row: 0.98 }

/** The look while pressed. With Reduce Motion on nothing moves; it dims instead. */
export function pressLook(size: PressSize, reduceMotion: boolean) {
  return reduceMotion
    ? { scale: 1, opacity: 0.7 }
    : { scale: PRESSED_SCALE[size], opacity: 1 }
}
