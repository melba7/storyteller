// LOFI-FORK: the bin that shows while something is carried on the bookcase (see docs/PLAN.md BS6,
// FORK.md).

/** Its size, and how high it stands over the window's bottom: over the tab bar and the mini player. */
export const BIN = { width: 200, height: 56, overBottom: 170 } as const

/** A finger this near the bin, around it, counts as over it. */
const REACH = 24

/** Where the bin stands in a window `width` by `height`. */
export function binFrame(width: number, height: number) {
  return {
    left: (width - BIN.width) / 2,
    top: height - BIN.overBottom - BIN.height,
    width: BIN.width,
    height: BIN.height,
  }
}

/** Whether a finger at `x`, `y` on the screen is over the bin. */
export function overBin(
  x: number,
  y: number,
  width: number,
  height: number,
): boolean {
  const bin = binFrame(width, height)
  return (
    x >= bin.left - REACH &&
    x <= bin.left + bin.width + REACH &&
    y >= bin.top - REACH &&
    y <= bin.top + bin.height + REACH
  )
}
