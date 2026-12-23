// LOFI-FORK: when a small copy of a cover is enough (see FORK.md).

interface Size {
  width: number
  height: number
}

/** How far a copy may be stretched before a cover looks soft. */
const STRETCH = 1.12

/**
 * Whether a cover's copy is large enough for its place. iOS makes the copy fit inside the place,
 * and the cover fills the place, so a copy of another shape is stretched until it does.
 */
export function copyFills(copy: Size, place: Size): boolean {
  const across = place.width / copy.width
  const down = place.height / copy.height
  const stretch = Math.max(across, down) / Math.min(across, down)
  return !(stretch > STRETCH)
}
