// LOFI-FORK: what stands in a grid of books while they are read (see FORK.md).
import { View } from "react-native"

import { Skeleton, SkeletonGroup } from "./Skeleton"
import { coverHeight } from "./books/bookSizes"
import { type BookGridFrame } from "./books/useBookTiles"
import { RADIUS, SPACE } from "./look"

const ROWS = 3

/** A book's tile in grey: its cover, then a bar for the title and a shorter one for its author. */
export function TileSkeleton({ width }: { width: number }) {
  return (
    <View style={{ width }}>
      <Skeleton
        width={width}
        height={coverHeight(width, "text")}
        radius={RADIUS.cover}
      />
      <View className="gap-2" style={{ paddingTop: SPACE.underCover + 4 }}>
        <Skeleton width="85%" height={12} radius={4} />
        <Skeleton width="55%" height={12} radius={4} className="mb-1" />
      </View>
    </View>
  )
}

/** A few rows of grey tiles between the page's sides, laid out as the grid's own are. */
export function GridSkeleton({
  grid: { columns, cell, gap, middle },
}: {
  grid: BookGridFrame
}) {
  return (
    <SkeletonGroup className="w-full">
      {Array.from({ length: ROWS }, (_, row) => (
        <View
          key={row}
          className="flex-row"
          style={{ paddingBottom: SPACE.gridRows }}
        >
          {Array.from({ length: columns }, (__, column) => (
            <View
              key={column}
              style={{
                marginLeft:
                  column === 0 ? 0 : column === columns / 2 ? middle : gap,
              }}
            >
              <TileSkeleton width={cell} />
            </View>
          ))}
        </View>
      ))}
    </SkeletonGroup>
  )
}
