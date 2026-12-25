// LOFI-FORK: when the loading shapes of a page are seen (see FORK.md). Pure, so it is tested without
// a phone.
import { MOVE } from "./look"

/** What is there sooner than this never shows a shape: it would only flicker. */
export const SHAPES_WAIT = 300

/** How much of the shapes is seen now, 0 to 1. `began` is when they were put on the page. */
export function shapesSeen(began: number | null, now: number): number {
  "worklet"
  if (began === null) return 0
  return Math.min(1, Math.max(0, (now - began - SHAPES_WAIT) / MOVE.quick))
}
