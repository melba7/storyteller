// LOFI-FORK: the podcasts section's chart pages (see FORK.md).
import { type GridFrame } from "@/apple-look/tileRules"

/**
 * The columns of a page of rows, in line with a grid of covers: two on the open phone, each as wide
 * as two covers, and one everywhere else.
 */
export function rowGrid(grid: GridFrame): GridFrame {
  const columns = grid.columns >= 4 ? 2 : 1
  const covers = grid.columns / columns
  return {
    ...grid,
    columns,
    cell: covers * grid.cell + (covers - 1) * grid.gap,
  }
}
