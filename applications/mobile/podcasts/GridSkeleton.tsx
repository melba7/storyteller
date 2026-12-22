// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import {
  artworkCorner,
  skeletonGridCells,
  skeletonSides,
} from "@/apple-look/skeletonSizes"

import { GRID_GAP, cellSize } from "./LibraryShows"
import { usePageFrame } from "./usePageFrame"

/**
 * The Shows grid while it loads: squares the size of its cells, on a loading page below the
 * bar. VoiceOver does not see it.
 */
export function GridSkeleton({ columns }: { columns: number }) {
  const frame = usePageFrame()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const size = cellSize(frame.width, columns)
  return (
    <SkeletonGroup>
      <View
        className="flex-row flex-wrap pt-1"
        style={{
          ...skeletonSides("belowBar", frame, insets),
          gap: GRID_GAP,
        }}
      >
        {Array.from(
          { length: skeletonGridCells(height, size, columns) },
          (_, index) => (
            <Skeleton
              key={index}
              width={size}
              height={size}
              radius={artworkCorner(size)}
            />
          ),
        )}
      </View>
    </SkeletonGroup>
  )
}
