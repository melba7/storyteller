// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useWindowDimensions } from "react-native"

/** How far words under a cover grow with iOS's text size. Past this a shelf gets too tall. */
export const TILE_MAX_SCALE = 1.5

/** The text size set in iOS, as far as the words of shelves and grids follow it. */
export function useTileScale(): number {
  const { fontScale } = useWindowDimensions()
  return Math.min(TILE_MAX_SCALE, fontScale)
}
