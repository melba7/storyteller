// LOFI-FORK: how high the tab bar and the mini player stand (see FORK.md). Measured on iOS 27.

/** The mini player's own height. */
const MINI = 48

/**
 * From the window's lower edge to the top of the mini player, or without one of the tab bar. On an
 * iPhone Duo the tabs mostly stand in the strip at the side, and only the mini player is below.
 */
export function overTabs({
  strip,
  mini,
}: {
  /** The bars stand in the strip at the side. */
  strip: boolean
  mini: boolean
}): number {
  if (strip) return mini ? 24 + MINI : 24
  return mini ? 91 + MINI : 83
}
