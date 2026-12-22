// LOFI-FORK: what stands in a grid of books while they are read (see FORK.md).
import { View } from "react-native"

import { Skeleton, SkeletonGroup } from "./Skeleton"
import { bookCoverSize } from "./skeletonSizes"

const ROWS = 3

/** A few rows of grey tiles, laid out as the grid's own are. */
export function GridSkeleton({
  columns,
  width,
}: {
  columns: number
  width: number
}) {
  const { height } = bookCoverSize(width)
  return (
    <SkeletonGroup className="w-full flex-row flex-wrap">
      {Array.from({ length: columns * ROWS }, (_, i) => (
        <View key={i} className="mx-1.5 my-2" style={{ width }}>
          <Skeleton width={width} height={height} />
          <Skeleton width="85%" height={12} className="mt-2" />
          <Skeleton width="55%" height={10} className="mt-2" />
        </View>
      ))}
    </SkeletonGroup>
  )
}
