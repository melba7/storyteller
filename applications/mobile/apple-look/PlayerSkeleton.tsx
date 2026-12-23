// LOFI-FORK: the Books player's shape while its book is read (see FORK.md).
import { useState } from "react"
import { View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { Skeleton, SkeletonGroup } from "./Skeleton"
import { clearSides } from "./sheetFrame"

/** As the player has it around its cover. */
const COVER_MARGIN = 16

/**
 * `rail`: the closed Duo, where the buttons at the top and bottom are in the strip. `beside`: a
 * phone on its side or an open Duo, where the cover is beside the controls. `compact`: a phone on
 * its side, where the height is short.
 */
export function PlayerSkeleton({
  rail,
  beside,
  compact,
}: {
  rail: boolean
  beside: boolean
  compact: boolean
}) {
  const insets = useSafeAreaInsets()
  const [region, setRegion] = useState({ height: 0, width: 0 })
  const cover = Math.max(
    0,
    Math.min(region.height, region.width) - COVER_MARGIN * 2,
  )
  return (
    <View className="bg-background android:pt-safe flex-1">
      <SkeletonGroup className="flex-1">
        {rail ? null : (
          <View
            className="w-full flex-row items-center justify-between pt-3 pb-2"
            style={clearSides(insets, 16)}
          >
            <View className="w-24">
              <Skeleton width={44} height={44} radius={22} />
            </View>
            <Skeleton width={120} height={12} />
            <View className="w-24 flex-row justify-end gap-2">
              <Skeleton width={44} height={44} radius={22} />
              <Skeleton width={44} height={44} radius={22} />
            </View>
          </View>
        )}
        <View
          className={`mb-4 flex-1 ${beside ? "flex-row" : "items-center"}`}
          style={clearSides(insets)}
        >
          <View
            className={`min-h-0 items-center justify-center pt-2 ${beside ? "w-[44%]" : "w-full grow"}`}
            onLayout={({ nativeEvent: { layout } }) =>
              setRegion({ height: layout.height, width: layout.width })
            }
          >
            <Skeleton width={cover} height={cover} radius={12} />
          </View>
          <View
            className={`items-center ${beside ? "w-[56%] justify-center" : "w-full"}`}
          >
            <View className={`w-full gap-2 px-6 pb-2 ${compact ? "" : "pt-4"}`}>
              <Skeleton width="80%" height={24} />
              <Skeleton width="55%" height={16} />
              <Skeleton width="40%" height={16} />
            </View>
            <View className="h-11 w-full justify-center px-6">
              <Skeleton width="100%" height={6} radius={3} />
            </View>
            <View className="w-full flex-row justify-between px-6">
              <Skeleton width={48} height={16} />
              <Skeleton width={96} height={16} />
              <Skeleton width={48} height={16} />
            </View>
            <View
              className={`w-full max-w-[400px] flex-row items-center justify-between px-6 ${rail ? "mt-3 pb-6" : compact ? "pb-2" : "mt-3 pb-3"}`}
            >
              <Skeleton width={44} height={44} radius={22} />
              <Skeleton width={56} height={56} radius={28} />
              <Skeleton width={72} height={72} radius={36} />
              <Skeleton width={56} height={56} radius={28} />
              <Skeleton width={44} height={44} radius={22} />
            </View>
            {rail ? null : (
              <View
                className={`w-full max-w-[430px] flex-row gap-2 px-6 ${compact ? "" : "pb-6"}`}
              >
                {["speed", "sleep", "sounds", "chapters"].map((chip) => (
                  <View key={chip} className="flex-1">
                    <Skeleton width="100%" height={56} radius={16} />
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </SkeletonGroup>
    </View>
  )
}
