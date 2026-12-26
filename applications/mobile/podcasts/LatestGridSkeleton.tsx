// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { GridRow } from "@/apple-look/GridRow"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { RADIUS, SPACE } from "@/apple-look/look"
import { type GridFrame, PLAY_LINE } from "@/apple-look/tileRules"
import { GRID_ROW_GAP } from "@/modules/podcasts/latestShelf"

import { useTileScale } from "./useTileScale"

/** A line of the title (`coverName`). A loading tile has two. */
const TITLE = 17.88
const WIDTHS = ["95%", "70%"] as const

/**
 * New's grid while it loads: two rows of covers with their words, in the grid's own sizes, so that
 * nothing moves when the episodes come.
 */
export function LatestGridSkeleton({ grid }: { grid: GridFrame }) {
  const scale = useTileScale()
  return (
    <SkeletonGroup>
      <View style={{ gap: GRID_ROW_GAP }}>
        {[0, 1].map((row) => (
          <GridRow key={row} grid={grid}>
            {Array.from({ length: grid.columns }, (_, column) => (
              <View key={column} style={{ width: grid.cell }}>
                <Skeleton height={grid.cell} radius={RADIUS.cover} />
                <View
                  className="flex-row items-center justify-between"
                  style={{
                    height: PLAY_LINE.height,
                    marginTop: SPACE.underCover,
                    marginBottom: PLAY_LINE.title,
                  }}
                >
                  <Skeleton width="50%" height={10} radius={5} />
                  <Skeleton
                    width={PLAY_LINE.height}
                    height={PLAY_LINE.height}
                    radius={PLAY_LINE.height / 2}
                  />
                </View>
                {WIDTHS.map((part) => (
                  <View
                    key={part}
                    className="justify-center"
                    style={{ height: TITLE * scale }}
                  >
                    <Skeleton width={part} height={10} radius={5} />
                  </View>
                ))}
              </View>
            ))}
          </GridRow>
        ))}
      </View>
    </SkeletonGroup>
  )
}
