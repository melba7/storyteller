// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View, useWindowDimensions } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { UP_NEXT_CARD } from "@/apple-look/skeletonSizes"
import { upNextCardSize } from "@/modules/podcasts/pageFrame"

import { usePageFrame } from "./usePageFrame"

/**
 * The Up Next shelf while it loads: two card outlines of the real cards' size, each with bars
 * where the words go and shapes where the buttons go. VoiceOver does not see it.
 */
export function UpNextSkeleton() {
  const frame = usePageFrame()
  const window = useWindowDimensions()
  const { width, height } = upNextCardSize(frame.width, window.height)
  const { radius, padding, button, gap } = UP_NEXT_CARD
  return (
    <SkeletonGroup>
      <View
        className="flex-row overflow-hidden"
        style={{ paddingLeft: frame.left, gap }}
      >
        {[0, 1].map((index) => (
          <View
            key={index}
            className="border-border justify-end border"
            style={{ width, height, borderRadius: radius, padding }}
          >
            <View className="gap-2" style={{ marginBottom: gap }}>
              <Skeleton width="40%" height={14} />
              <Skeleton width="85%" height={20} />
              <Skeleton width="65%" height={14} />
            </View>
            <View className="flex-row justify-between">
              <Skeleton width={110} height={button} radius={button / 2} />
              <Skeleton width={button} height={button} radius={button / 2} />
            </View>
          </View>
        ))}
      </View>
    </SkeletonGroup>
  )
}
