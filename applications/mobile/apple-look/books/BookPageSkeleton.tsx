// LOFI-FORK: the shapes of a book's page while the book is read (see FORK.md).
import { View } from "react-native"

import { useStandingFold } from "@/apple-look/Halves"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { BUTTON, RADIUS, SPACE } from "@/apple-look/look"
import { BelowBar } from "@/podcasts/ScreenBar"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { pageCover } from "./bookPage"

/** Seen only when a book is opened from outside, before the library is read. They stand still. */
export function BookPageSkeleton() {
  const { height } = useWindowFrame()
  const { width } = usePageFrame()
  const beside = useStandingFold() !== null
  const cover = pageCover({ width, height }, "text", false)
  if (beside) return <BelowBar>{null}</BelowBar>
  return (
    <BelowBar>
      <SkeletonGroup className="w-full pt-2">
        <View className="items-center" style={{ gap: SPACE.gridRows }}>
          <Skeleton
            width={cover}
            height={(cover * 3) / 2}
            radius={RADIUS.cover}
          />
          <Skeleton
            width={BUTTON.pillWidth}
            height={BUTTON.height}
            radius={BUTTON.height / 2}
          />
        </View>
        <View className="gap-3 px-5 pt-6">
          <Skeleton height={18} width="60%" />
          <Skeleton height={12} width="40%" />
          <Skeleton height={12} width="100%" />
          <Skeleton height={12} width="100%" />
        </View>
      </SkeletonGroup>
    </BelowBar>
  )
}
