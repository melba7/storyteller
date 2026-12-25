// LOFI-FORK: where the covers of a grid stand in a list of equal columns (see FORK.md).
//
// Pure, so that it can be tested without the app. The list gives each column the same share of the
// page's width. The covers have gaps between them and none after the last, and while the phone is
// half folded a wider one in the middle. So each cover is moved a little in its share.
import { type GridFrame } from "@/apple-look/tileRules"

type Frame = Pick<GridFrame, "columns" | "cell" | "gap" | "middle">

/** Where the cover of a column begins, from the first one's left edge. */
function startOf({ columns, cell, gap, middle }: Frame, column: number) {
  const bent = column >= columns / 2 && columns > 1 ? middle - gap : 0
  return column * (cell + gap) + bent
}

/** How wide a whole row is, from its first cover's left edge to its last one's right edge. */
export function rowWidth(frame: Frame): number {
  return startOf(frame, frame.columns - 1) + frame.cell
}

/** How far a cover stands from the left end of its column's share of the row. */
export function cellShift(frame: Frame, column: number): number {
  return startOf(frame, column) - (column * rowWidth(frame)) / frame.columns
}

/** The first and the last place of the row that the item at `index` stands in. */
export function rowOf(index: number, columns: number): [number, number] {
  const first = index - (index % columns)
  return [first, first + columns]
}
