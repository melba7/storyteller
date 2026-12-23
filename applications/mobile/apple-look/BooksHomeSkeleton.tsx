// LOFI-FORK: what stands on the Books home while the books are read (see FORK.md).
import { View } from "react-native"

import { TileSkeleton } from "./GridSkeleton"
import { Skeleton, SkeletonGroup } from "./Skeleton"
import { CONTINUE_CARD, bookCoverSize, continueCardSize } from "./skeletonSizes"

const TILES = [0, 1, 2]

/** The Continue card and the first shelf, as grey shapes of their sizes. */
export function BooksHomeSkeleton() {
  const { cover, padding, radius, gap, buttonsHeight, maxWidth } = CONTINUE_CARD
  const { height } = continueCardSize(maxWidth)
  const tile = bookCoverSize().width
  return (
    <SkeletonGroup className="w-full gap-7">
      <View className="px-safe-or-4 plus:px-safe-or-5 w-full">
        <View
          className="border-border w-full border"
          // The border is part of the card's height, so the padding gives its width up.
          style={{
            maxWidth,
            height,
            borderRadius: radius,
            padding: padding - 1,
            gap,
          }}
        >
          <View className="flex-row" style={{ gap }}>
            <Skeleton width={cover.width} height={cover.height} radius={6} />
            <View className="flex-1 gap-2.5 pt-1">
              <Skeleton width="55%" height={10} />
              <Skeleton width="90%" height={18} />
              <Skeleton width="70%" height={12} />
              <Skeleton width="100%" height={4} className="mt-1.5" />
            </View>
          </View>
          <Skeleton height={buttonsHeight} radius={buttonsHeight / 2} />
        </View>
      </View>
      <View className="gap-3">
        <View className="px-safe-or-4 plus:px-safe-or-5 h-7 justify-center">
          <Skeleton width={170} height={20} />
        </View>
        <View className="px-safe-or-4 plus:px-safe-or-5 w-full flex-row gap-3 overflow-hidden">
          {TILES.map((i) => (
            <TileSkeleton key={i} width={tile} />
          ))}
        </View>
      </View>
    </SkeletonGroup>
  )
}
