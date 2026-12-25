// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useWindowDimensions } from "react-native"

import { GUTTER } from "@/modules/podcasts/pageFrame"

import { usePageFrame } from "./usePageFrame"

/** The room between a page's sides, and what lies between two tiles there. */
function useRoom() {
  const { left, right, width } = usePageFrame()
  const room = width - 2 * GUTTER
  const gap = room >= 700 ? 16 : 12
  const columns = Math.max(2, Math.round((room + gap) / (195 + gap)))
  return {
    left,
    right,
    room,
    gap,
    columns,
    cell: Math.max(1, Math.floor((room - gap * (columns - 1)) / columns)),
  }
}

/** The grid of covers or of category tiles: 2 beside each other closed, 4 open, 3 upright. */
export function useGridFrame(_kind: "shows" | "tiles") {
  const { left, right, gap, columns, cell } = useRoom()
  return { columns, cell, gap, left, right }
}

/** What stands in a row that scrolls sideways, and `step`, from one to the next. */
export function useShelfTile(kind: "show" | "card" | "feature" | "row") {
  const { room, gap, cell } = useRoom()
  const tile = (width: number, height: number) => ({
    width,
    height,
    gap,
    step: width + gap,
  })
  if (kind === "show") return tile(cell, cell)
  const pair = 2 * cell + gap
  if (kind === "row") return tile(pair, 0)
  if (kind === "feature") return tile(pair, Math.round((pair * 2) / 3))
  const card = Math.round(pair * (room >= 500 ? 0.655 : 0.735))
  return tile(card, Math.round((card * 4) / 3))
}

/** How far words under a cover grow with iOS's text size. Past this a shelf gets too tall. */
export const TILE_MAX_SCALE = 1.5

/** The text size set in iOS, as far as the words of shelves and grids follow it. */
export function useTileScale(): number {
  const { fontScale } = useWindowDimensions()
  return Math.min(TILE_MAX_SCALE, fontScale)
}
