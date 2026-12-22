// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import {
  EPISODE_LIST_ROW,
  EPISODE_ROW,
  type SkeletonPlace,
  episodeListRowHeight,
  skeletonRowCount,
  skeletonSides,
} from "@/apple-look/skeletonSizes"

import { usePageFrame } from "./usePageFrame"

/**
 * A loading list, enough rows to fill the window. `episodes` draws rows the size of an
 * `EpisodeRow` (the words beside its artwork, the play capsule and "..." under them), so the
 * list does not jump when the episodes arrive; else a row is a square and two bars. `place`
 * says what side padding the list around it already has. VoiceOver does not see it.
 */
export function RowsSkeleton({
  place = "belowBar",
  episodes = false,
}: {
  place?: SkeletonPlace
  episodes?: boolean
}) {
  const frame = usePageFrame()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const count = episodes
    ? skeletonRowCount(height, episodeListRowHeight())
    : skeletonRowCount(height)
  return (
    <SkeletonGroup>
      <View style={skeletonSides(place, frame, insets)}>
        {Array.from({ length: count }, (_, index) =>
          episodes ? (
            <EpisodeRowShape key={index} />
          ) : (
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
          ),
        )}
      </View>
    </SkeletonGroup>
  )
}

/** One episode row's shape: as tall as `episodeListRowHeight`. */
function EpisodeRowShape() {
  const { padding, artwork, radius, gap, buttons, capsule, line } =
    EPISODE_LIST_ROW
  return (
    <View
      className="border-foreground/10"
      style={{
        height: episodeListRowHeight(),
        paddingVertical: padding,
        borderBottomWidth: line,
        gap,
      }}
    >
      <View className="flex-row gap-3" style={{ height: artwork }}>
        {/* The date line, two lines of title and two of description. */}
        <View className="flex-1 gap-1.5 pt-0.5">
          <Skeleton width="40%" height={12} />
          <Skeleton width="90%" height={16} />
          <Skeleton width="70%" height={16} />
          <Skeleton width="85%" height={12} />
          <Skeleton width="60%" height={12} />
        </View>
        <Skeleton width={artwork} height={artwork} radius={radius} />
      </View>
      <View className="flex-row items-center" style={{ height: buttons }}>
        <Skeleton
          width={capsule.width}
          height={capsule.height}
          radius={capsule.height / 2}
        />
      </View>
    </View>
  )
}
