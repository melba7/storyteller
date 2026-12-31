// LOFI-FORK: which rows of the bookcase are drawn (see docs/PLAN.md BS2, FORK.md).
//
// A book is a dozen views, a picture and two gestures. All sizes are known before anything is drawn,
// so only the rows near the window are: the others keep their room, and nothing moves when they come.

/** The bookcase hears how far the page is scrolled only in steps of this many points. */
export const STEP = 240
/** What is drawn above and below the window beside that. A quick flick goes about so far in 0.1 s. */
const AROUND = 400
/** Over the bookcase stand the title, the book one reads and the search, so its first rows do. */
const FIRST = 0.65

/** The part of the bookcase that is drawn, in points from its top. */
export interface Seen {
  from: number
  to: number
}

/** In a window `height` high whose top is `step` steps under the bookcase's top. */
export function seenAround(step: number, height: number): Seen {
  return {
    from: step * STEP - AROUND,
    to: (step + 1) * STEP + height + AROUND,
  }
}

/** The first picture of the page has only what fits on the screen, so that it comes at once. */
export function seenFirst(height: number): Seen {
  return { from: 0, to: height * FIRST }
}

/** The rows, from `first` to before `end`, of a shelf whose rows begin at `top`. */
export function rowsSeen(
  top: number,
  rowHeight: number,
  rows: number,
  { from, to }: Seen,
): { first: number; end: number } {
  const inside = (row: number) => Math.max(0, Math.min(rows, row))
  const first = inside(Math.floor((from - top) / rowHeight))
  return {
    first,
    end: Math.max(first, inside(Math.ceil((to - top) / rowHeight))),
  }
}

/** Between two shelves, and a heading with the room under it, until its real height is known. */
export const UNDER_SHELF = 28
const HEADING = 36

/** Where the rows of each shelf begin, from the bookcase's top. */
export function rowTops(
  shelves: readonly { rows: number; heading: number | undefined }[],
  rowHeight: number,
): number[] {
  let y = 0
  return shelves.map(({ rows, heading = HEADING }) => {
    const top = y + heading
    y = top + rows * rowHeight + UNDER_SHELF
    return top
  })
}
