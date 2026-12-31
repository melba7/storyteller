// LOFI-FORK: what a finger that carries something over the bookcase does to it (see docs/PLAN.md
// BS3, FORK.md). Pure rules; the ones with "worklet" run on the UI thread, once in each frame.
import { type PlacedItem, dropIndex, rowCount } from "./shelfRows"

/** A finger this close to the top or bottom of the window scrolls the page, up to this fast. */
export const EDGE = 110
export const FASTEST = 14
/** A finger a little over a shelf's heading still means that shelf. */
const OVER_HEADING = 44

/** How far the page runs in one frame while the finger is at `y` of a window `height` high. */
export function edgeSpeed(y: number, height: number): number {
  "worklet"
  if (y < EDGE) return -FASTEST * (1 - y / EDGE)
  if (y > height - EDGE) return FASTEST * (1 - (height - y) / EDGE)
  return 0
}

/** A place on the bookcase: before the `index`th thing of a shelf, what is carried not counted. */
export interface Aim {
  shelf: string
  index: number
}

export interface AimShelf {
  id: string
  /** Where its rows begin, from the bookcase's top. */
  top: number
  /** Where its things stand without the one that is carried. */
  placed: readonly PlacedItem[]
}

/** The place that a finger at `x`, `y` on the bookcase means; rows are `row` high. */
export function aimAt(
  shelves: readonly AimShelf[],
  x: number,
  y: number,
  row: number,
): Aim | null {
  let found: Aim | null = null
  for (const { id, top, placed } of shelves) {
    if (y < top - OVER_HEADING && found) break
    const at = Math.floor((y - top) / row)
    const inRow = Math.max(0, Math.min(rowCount(placed), at))
    found = { shelf: id, index: dropIndex(placed, inRow, x) }
  }
  return found
}
