// LOFI-FORK: the book page's shapes while the book is read (see FORK.md).
import { ScrollView, View, useWindowDimensions } from "react-native"

import { ScreenBackButton } from "@/components/ScreenBackButton"
import { usesSystemHeader } from "@/lib/nativeChrome"
import { cn } from "@/lib/utils"

import { Skeleton, SkeletonGroup } from "./Skeleton"
import { coverTrim } from "./bookPageActions"
import { bookPageCoverSize } from "./skeletonSizes"

export function BookPageSkeleton() {
  const { height: windowHeight } = useWindowDimensions()
  const size = bookPageCoverSize(windowHeight)
  // The covers that have the book's shape are drawn at 80 % of their box.
  const trim = coverTrim(size, false)

  return (
    <View className="flex-1">
      <ScreenBackButton />
      <ScrollView
        contentInsetAdjustmentBehavior={
          usesSystemHeader ? "automatic" : "never"
        }
      >
        <SkeletonGroup
          className={cn(
            "px-safe-or-5 w-full max-w-[720px] items-center self-center",
            !usesSystemHeader && "pt-safe",
          )}
        >
          {/* The title lands where the real one does, under the blank of the cover's box. */}
          <View style={{ marginTop: 8, marginBottom: trim.top + 4 }}>
            <Skeleton
              width={size.width * 0.8}
              height={size.height - 2 * trim.top}
              radius={12}
            />
          </View>
          <View className="items-center gap-2">
            <Skeleton width={180} height={24} radius={12} />
            <Skeleton width={200} height={14} radius={7} />
            <Skeleton width={220} height={14} radius={7} />
          </View>
          <View className="mt-4 w-full max-w-[430px] gap-2.5">
            <View className="flex-row gap-2.5">
              <Skeleton height={48} radius={24} className="flex-1" />
              <Skeleton height={48} radius={24} className="flex-1" />
            </View>
            <View className="flex-row gap-2.5">
              <Skeleton height={64} radius={16} className="flex-1" />
              <Skeleton height={64} radius={16} className="flex-1" />
              <Skeleton height={64} radius={16} className="flex-1" />
            </View>
          </View>
          <View className="mt-6 gap-3 self-stretch">
            <Skeleton height={14} width="100%" />
            <Skeleton height={14} width="100%" />
            <Skeleton height={14} width="60%" />
          </View>
        </SkeletonGroup>
      </ScrollView>
    </View>
  )
}
