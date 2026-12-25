// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { RADIUS, SPACE } from "@/apple-look/look"
import { GRID_ROW_GAP } from "@/modules/podcasts/latestShelf"

import { type useGridFrame, useTileScale } from "./useTiles"

/** The lines under a cover, as high as their text styles are: the date, a title of two, the show. */
const LINES = [16.1, 17.88, 17.88, 17.88]
const WIDTHS = ["55%", "95%", "70%", "60%"] as const

/**
 * New's grid while it loads: two rows of covers with their words, in the grid's own sizes, so that
 * nothing moves when the episodes come.
 */
export function LatestGridSkeleton({
  grid,
}: {
  grid: ReturnType<typeof useGridFrame>
}) {
  const scale = useTileScale()
  return (
    <SkeletonGroup>
      <View style={{ gap: GRID_ROW_GAP }}>
        {[0, 1].map((row) => (
          <View
            key={row}
            style={{
              flexDirection: "row",
              gap: grid.gap,
              paddingLeft: grid.left,
              paddingRight: grid.right,
            }}
          >
            {Array.from({ length: grid.columns }, (_, column) => (
              <View key={column} style={{ width: grid.cell }}>
                <Skeleton height={grid.cell} radius={RADIUS.cover} />
                <View style={{ marginTop: SPACE.underCover, gap: 1 }}>
                  {LINES.map((height, line) => (
                    <View
                      key={line}
                      className="justify-center"
                      style={{ height: height * scale }}
                    >
                      <Skeleton width={WIDTHS[line]!} height={10} radius={5} />
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
        ))}
      </View>
    </SkeletonGroup>
  )
}
