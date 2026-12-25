// LOFI-FORK: what stands on Books' Home while the books are read (see FORK.md).
import { View } from "react-native"

import { ShelfRoom } from "@/podcasts/ShelfRoom"
import {
  usePageFrame,
  useShelfFrame,
  useShelfTile,
} from "@/podcasts/usePageFrame"

import { TileSkeleton } from "./GridSkeleton"
import { Skeleton, SkeletonGroup } from "./Skeleton"
import { useWindowFrame } from "./WindowFrame"
import { cardHeight } from "./books/bookSizes"
import { useCardRoom } from "./books/useCardRoom"
import { RADIUS, SPACE } from "./look"
import { fillsScreen } from "./sheetFrame"

const TILES = [0, 1, 2, 3, 4, 5, 6]

/** The Continue card alone, in grey. On the open phone it stands in the left half. */
export function CardSkeleton() {
  const { left, right } = usePageFrame()
  const { room, half } = useCardRoom()
  const width = half ?? room
  const height = cardHeight(width, fillsScreen(useWindowFrame()))
  return (
    <View style={{ paddingLeft: left, paddingRight: right }}>
      <Skeleton width={width} height={height} radius={RADIUS.card} />
    </View>
  )
}

/** The Continue card and the first shelf, as grey shapes of their sizes. */
export function BooksHomeSkeleton() {
  const { left } = usePageFrame()
  const { inside } = useShelfFrame()
  const { width, gap } = useShelfTile("book")
  return (
    <SkeletonGroup>
      <View style={{ gap: SPACE.shelves }}>
        <CardSkeleton />
        <View style={{ gap: SPACE.underHeading }}>
          <View
            style={{ height: 28, justifyContent: "center", marginLeft: left }}
          >
            <Skeleton width={180} height={18} radius={5} />
          </View>
          <ShelfRoom>
            <View
              className="flex-row overflow-hidden"
              style={[inside, { gap }]}
            >
              {TILES.map((tile) => (
                <TileSkeleton key={tile} width={width} />
              ))}
            </View>
          </ShelfRoom>
        </View>
      </View>
    </SkeletonGroup>
  )
}
