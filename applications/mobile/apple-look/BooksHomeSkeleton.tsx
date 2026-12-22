// LOFI-FORK: what stands on the Books home while the books are read (see FORK.md).
import { View } from "react-native"

import { Skeleton, SkeletonGroup } from "./Skeleton"
import { CONTINUE_CARD, bookCoverSize, continueCardSize } from "./skeletonSizes"

const TILES = [0, 1, 2]

/** The Continue card and the first shelf, as grey shapes of their sizes. */
export function BooksHomeSkeleton() {
  const { cover, padding, radius, gap, buttonsHeight, maxWidth } = CONTINUE_CARD
  const { height } = continueCardSize(maxWidth)
  const tile = bookCoverSize()
  return (
    <SkeletonGroup className="w-full gap-7">
      <View className="plus:px-5 w-full px-4">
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
      <View className="gap-2">
        <View className="plus:px-5 h-7 justify-center px-4">
          <Skeleton width={170} height={20} />
        </View>
        <View className="plus:px-5 w-full flex-row gap-3 overflow-hidden px-4">
          {TILES.map((i) => (
            <View key={i} style={{ width: tile.width }}>
              <Skeleton width={tile.width} height={tile.height} />
              <Skeleton width={tile.width - 20} height={12} className="mt-2" />
              <Skeleton width={tile.width - 50} height={10} className="mt-2" />
            </View>
          ))}
        </View>
      </View>
    </SkeletonGroup>
  )
}
