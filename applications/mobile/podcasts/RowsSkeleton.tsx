// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import {
  EPISODE_ROW,
  type SkeletonPlace,
  skeletonRowCount,
  skeletonSides,
} from "@/apple-look/skeletonSizes"

import { usePageFrame } from "./usePageFrame"

/**
 * A loading list: rows of a square and two bars, enough to fill the window. `place` says what
 * side padding the list around it already has. VoiceOver does not see it.
 */
export function RowsSkeleton({
  place = "belowBar",
}: {
  place?: SkeletonPlace
}) {
  const frame = usePageFrame()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  return (
    <SkeletonGroup>
      <View style={skeletonSides(place, frame, insets)}>
        {Array.from({ length: skeletonRowCount(height) }, (_, index) => (
          <View
            key={index}
            className="flex-row items-center py-2"
            style={{ gap: EPISODE_ROW.gap }}
          >
            <Skeleton
              width={EPISODE_ROW.square}
              height={EPISODE_ROW.square}
              radius={EPISODE_ROW.radius}
            />
            <View className="flex-1 gap-2">
              <Skeleton width="75%" height={EPISODE_ROW.barHeight} />
              <Skeleton width="45%" height={EPISODE_ROW.barHeight} />
            </View>
          </View>
        ))}
      </View>
    </SkeletonGroup>
  )
}
