// LOFI-FORK: what a press looks like (see docs/POLISH-DESIGN.md, section 5, and FORK.md).

/** A button, a cover or card, or a row as wide as the page. */
export type PressSize = "button" | "tile" | "row"

/** How a button dims under the finger, and how long that takes there and back (milliseconds). */
export const PRESS = { opacity: 0.5, down: 100, up: 200 } as const

/**
 * Whether it dims while pressed. Only buttons do. A cover, a card and a row show nothing, as in
 * Apple Podcasts, because the page they open starts at once. What does not say its `size` counts as
 * a button when it is no larger than one.
 */
export function dims(
  size: PressSize | undefined,
  width: number,
  height: number,
): boolean {
  if (size !== undefined) return size === "button"
  return height <= 50 || (height <= 100 && width <= 200)
}
