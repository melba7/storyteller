// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { GridRow } from "@/apple-look/GridRow"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { RADIUS, SPACE } from "@/apple-look/look"
import { SHOW_CELL_LINE, skeletonGridRows } from "@/apple-look/skeletonSizes"
import { type GridKind } from "@/apple-look/tileRules"

import { useGridFrame } from "./usePageFrame"
import { useTileScale } from "./useTileScale"

/**
 * A grid of shows while it loads: covers with their two lines under them, in the grid's own places,
 * so that nothing moves when the shows come. It stands on a loading page below the bar. `kind` is
 * the one the grid is laid out with: "books" for the small covers.
 */
export function GridSkeleton({
  kind = "shows",
}: {
  kind?: GridKind
  /** The grid's own columns are used. */
  columns?: number
}) {
  const window = useWindowFrame()
  const grid = useGridFrame(kind)
  const line = SHOW_CELL_LINE * useTileScale()
  const under = SPACE.underCover + 2 * line + SPACE.gridRows
  // The page has kept clear of the strip already.
  const inside = {
    ...grid,
    left: grid.left - window.left,
    right: grid.right - window.right,
  }
  return (
    <SkeletonGroup>
      {Array.from(
        { length: skeletonGridRows(window.height, grid.cell + under) },
        (_, row) => (
          <GridRow key={row} grid={inside}>
            {Array.from({ length: grid.columns }, (_, column) => (
              <View key={column} style={{ height: grid.cell + under }}>
                <Skeleton
                  width={grid.cell}
                  height={grid.cell}
                  radius={RADIUS.cover}
                />
                <View style={{ marginTop: SPACE.underCover }}>
                  {(["80%", "55%"] as const).map((words) => (
                    <View
                      key={words}
                      className="justify-center"
                      style={{ height: line }}
                    >
                      <Skeleton width={words} height={10} radius={5} />
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </GridRow>
        ),
      )}
    </SkeletonGroup>
  )
}
