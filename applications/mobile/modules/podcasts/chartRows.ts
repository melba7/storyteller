// LOFI-FORK: the podcasts section's chart pages (see FORK.md).
import { type GridFrame } from "@/apple-look/tileRules"

/** Between two columns of rows: the button at a row's end and the next row's number stand apart. */
const APART = 40

/**
 * The columns of a page of rows, from side to side like a grid of covers: two on the open phone and
 * one everywhere else.
 */
export function rowGrid(grid: GridFrame): GridFrame {
  const columns = grid.columns >= 4 ? 2 : 1
  const covers = grid.columns / columns
  const cell = covers * grid.cell + (covers - 1) * grid.gap
  if (columns === 1 || grid.middle >= APART) return { ...grid, columns, cell }
  return {
    ...grid,
    columns,
    cell: cell - (APART - grid.middle) / 2,
    gap: APART,
    middle: APART,
  }
}
