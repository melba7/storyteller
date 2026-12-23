// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import {
  artworkCorner,
  skeletonGridCells,
  skeletonSides,
} from "@/apple-look/skeletonSizes"

import { GRID_GAP, cellSize } from "./LibraryShows"
import { usePageFrame } from "./usePageFrame"

/**
 * The Shows grid while it loads: squares the size of its cells, on a loading page below the
 * bar.
 */
export function GridSkeleton({ columns }: { columns: number }) {
  const frame = usePageFrame()
  const window = useWindowFrame()
  const size = cellSize(frame.width, columns)
  return (
    <SkeletonGroup>
      <View
        className="flex-row flex-wrap pt-1"
        style={{
          ...skeletonSides("belowBar", frame, window),
          gap: GRID_GAP,
        }}
      >
        {Array.from(
          { length: skeletonGridCells(window.height, size, columns) },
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
