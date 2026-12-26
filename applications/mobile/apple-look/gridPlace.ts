// LOFI-FORK: the place in a grid of books when its columns change (see FORK.md).

/** A grid of books as it is scrolled now. */
export interface ScrolledGrid {
  columns: number
  count: number
  /** How high the window is. */
  height: number
  scroll: number
  /** How high what stands above the first row is. */
  header: number
  /** Where the row of a book starts, counted from the first row. */
  positionAt: (index: number) => number
}

/**
 * The book that a grid keeps in the middle of the window when its columns change, 0 for the top
 * of the page. It is the first of the row that stands there. Opening and closing an iPhone Duo
 * again and again would go up the list that way, so `kept`, the book of the change before, goes
 * on while it stands in that row.
 */
export function bookToKeep(
  kept: number,
  { columns, count, height, scroll, header, positionAt }: ScrolledGrid,
): number {
  if (scroll <= 0) return 0
  const middle = scroll + height / 2 - header
  let first = 0
  while (first + columns < count && positionAt(first + columns) <= middle) {
    first += columns
  }
  return kept >= first && kept < first + columns ? kept : first
}

/**
 * Where a grid is scrolled to once what stands over it has another height, or null where it stays.
 * While that is out of sight the books stay where they are on the glass.
 */
export function scrollWithHeader(
  scroll: number,
  before: number,
  after: number,
): number | null {
  const grown = after - before
  return before === 0 || Math.abs(grown) < 1 || scroll < before
    ? null
    : scroll + grown
}
