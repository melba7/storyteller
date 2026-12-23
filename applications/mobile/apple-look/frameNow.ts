// LOFI-FORK: the window's frame at the moment it gets a new size (see FORK.md).

/** A page's size, and how much of it iOS keeps for itself at the left and at the right. */
export interface Frame {
  width: number
  height: number
  left: number
  right: number
}

type Size = Pick<Frame, "width" | "height">

export function sizeOf({ width, height }: Size): string {
  return `${Math.round(width)} ${Math.round(height)}`
}

/**
 * The frame of a window of this `size`. `told` is iOS's last word on it, which comes up to 0.4
 * seconds after a new size. Until then it is the frame of the last time the window had this size,
 * out of `seen`. An iPhone Duo's strip of buttons is as wide on the other screen, so there the
 * first time is no guess either. Else the page keeps its old frame for that moment.
 */
export function frameNow(
  size: Size,
  told: Frame,
  seen: ReadonlyMap<string, Frame>,
): Frame {
  if (sizeOf(size) === sizeOf(told)) return told
  const before = seen.get(sizeOf(size))
  if (before) return before
  const { left, right } = told
  if (left === right) return told
  return { width: size.width, height: size.height, left, right }
}
