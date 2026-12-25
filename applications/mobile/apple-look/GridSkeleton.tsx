// LOFI-FORK: what stands in a grid of books while they are read (see FORK.md).
import { View, useWindowDimensions } from "react-native"

import { Skeleton, SkeletonGroup } from "./Skeleton"
import { coverHeight, underCover } from "./books/bookSizes"
import { RADIUS, SPACE } from "./look"
import { type GridFrame, cellStyle } from "./tileRules"

const ROWS = 3

/** A book's tile in grey, as high as a real one: its cover, two bars for the title and one more. */
export function TileSkeleton({ width }: { width: number }) {
  const { fontScale } = useWindowDimensions()
  return (
    <View style={{ width }}>
      <Skeleton
        width={width}
        height={coverHeight(width, "text")}
        radius={RADIUS.cover}
      />
      <View
        className="justify-around"
        style={{ height: underCover(fontScale), paddingTop: SPACE.underCover }}
      >
        <Skeleton width="90%" height={12} radius={4} />
        <Skeleton width="60%" height={12} radius={4} />
        <Skeleton width="45%" height={12} radius={4} />
      </View>
    </View>
  )
}

/** A few rows of grey tiles between the page's sides, laid out as the grid's own are. */
export function GridSkeleton({ grid }: { grid: GridFrame }) {
  return (
    <SkeletonGroup className="w-full">
      {Array.from({ length: ROWS }, (_, row) => (
        <View
          key={row}
          className="flex-row"
          style={{ paddingBottom: SPACE.gridRows }}
        >
          {Array.from({ length: grid.columns }, (__, column) => (
            <View key={column} style={cellStyle(grid, column)}>
              <TileSkeleton width={grid.cell} />
            </View>
          ))}
        </View>
      ))}
    </SkeletonGroup>
  )
}
