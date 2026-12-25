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
import { CARD_ROWS, cardHeight, coverHeight } from "./books/bookSizes"
import { useCardCover } from "./books/useCardCover"
import { useCardRoom } from "./books/useCardRoom"
import { BESIDE_CARD } from "./continueCard"
import { RADIUS, SPACE } from "./look"

const TILES = [0, 1, 2, 3, 4, 5, 6]

/** One of the books beside the card: its cover and two bars. */
function RowSkeleton() {
  return (
    <View
      className="flex-row items-center"
      style={{ gap: SPACE.besidePicture }}
    >
      <Skeleton
        width={CARD_ROWS.cover}
        height={coverHeight(CARD_ROWS.cover, "text")}
        radius={RADIUS.smallCover}
      />
      <View className="gap-2.5">
        <Skeleton width={180} height={14} radius={4} />
        <Skeleton width={60} height={12} radius={4} />
      </View>
    </View>
  )
}

/** The Continue card in grey. On the open phone three books stand beside it. */
function CardSkeleton() {
  const { left, right } = usePageFrame()
  const { room, half } = useCardRoom()
  const height = cardHeight(useCardCover())
  return (
    <View
      className="flex-row"
      style={{
        paddingLeft: left,
        paddingRight: right,
        gap: 2 * CARD_ROWS.side,
      }}
    >
      <Skeleton width={half ?? room} height={height} radius={RADIUS.card} />
      {half === null ? null : (
        <View className="justify-between">
          {Array.from({ length: BESIDE_CARD }, (_, row) => (
            <RowSkeleton key={row} />
          ))}
        </View>
      )}
    </View>
  )
}

/** The Continue card and the first shelf, as grey shapes of their sizes. */
export function BooksHomeSkeleton() {
  const { left } = usePageFrame()
  // On the open phone the books with buttons stand beside the card, and not on this shelf.
  const button = useCardRoom().half === null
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
                <TileSkeleton key={tile} width={width} button={button} />
              ))}
            </View>
          </ShelfRoom>
        </View>
      </View>
    </SkeletonGroup>
  )
}
