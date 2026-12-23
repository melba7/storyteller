// LOFI-FORK: a long page of shelves is drawn a few at a time, so it opens fast (see FORK.md).

/** How many shelves a page draws with its first frame. */
export const FIRST_SHELVES = 2
/** How many more it draws each time the phone has a moment. */
const SHELF_STEP = 2

/** How many shelves to draw next, out of `total`. It never goes back down. */
export function nextShelfCount(drawn: number, total: number) {
  return Math.max(drawn, Math.min(total, drawn + SHELF_STEP))
}
