// LOFI-FORK: what stands in a grid of books while they are read (see FORK.md).
import { View } from "react-native"

import { Skeleton, SkeletonGroup } from "./Skeleton"
import { bookTileCover } from "./skeletonSizes"

const ROWS = 3

/** A book's tile in grey: its cover, then a bar in the middle of each of the two lines under it. */
export function TileSkeleton({ width }: { width: number }) {
  const cover = bookTileCover(width)
  return (
    <View style={{ width }}>
      <Skeleton width={cover.width} height={cover.height} />
      <Skeleton width="85%" height={12} className="mt-[19px]" />
      <Skeleton width="55%" height={10} className="mt-2 mb-1" />
    </View>
  )
}

/** A few rows of grey tiles, laid out as the grid's own are. */
export function GridSkeleton({
  columns,
  width,
}: {
  columns: number
  width: number
}) {
  return (
    <SkeletonGroup className="w-full flex-row flex-wrap">
      {Array.from({ length: columns * ROWS }, (_, i) => (
        <View key={i} className="mx-1.5 my-3">
          <TileSkeleton width={width} />
        </View>
      ))}
    </SkeletonGroup>
  )
}
