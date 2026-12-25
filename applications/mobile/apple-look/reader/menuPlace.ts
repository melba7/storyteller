// LOFI-FORK: where the menu of selected words stands (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReaderPlace } from "./readerPlace"

/** Between the menu and the words, and the least between it and the screen's edges. */
const GAP = 8
/** Down to under a line of the book, where there is no room above it. */
const UNDER = 40

/**
 * Above the words, in the middle of them, but never over the buttons in the strip and never across
 * the fold. `x` is the middle of the words, `y` their upper edge.
 */
export function menuPlace(
  { x, y }: { x: number; y: number },
  menu: { width: number; height: number },
  window: { width: number },
  { page, fold }: Pick<ReaderPlace, "page" | "fold">,
): { left: number; top: number } {
  const from = fold !== null && x > fold ? fold : page.left
  const to = fold !== null && x <= fold ? fold : window.width - page.right
  const left = Math.min(x - menu.width / 2, to - GAP - menu.width)
  const above = y - GAP - menu.height
  return {
    left: Math.max(from + GAP, left),
    top: above >= GAP ? above : y + UNDER,
  }
}
