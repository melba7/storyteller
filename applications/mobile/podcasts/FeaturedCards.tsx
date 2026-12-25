// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { ScrollView, type ScrollViewInstance, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { RADIUS, SPACE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { type FeaturedCard } from "@/modules/podcasts/featured"

import { Artwork } from "./Artwork"
import { useChartHref } from "./ChartRow"
import { PressableScale } from "./PressableScale"
import { ShelfRoom } from "./ShelfRoom"
import { ShowLink } from "./ShowLink"
import { useShelfFrame, useShelfTile } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"
import { TILE_MAX_SCALE, useTileScale } from "./useTileScale"

/** The words over a picture: what it is, the show in large words, who makes it. */
const WORDS = 16.1 + 25.04 + 19.67

function Card({
  card: { label, show },
  width,
  height,
}: {
  card: FeaturedCard
  width: number
  height: number
}) {
  const { onPress, ...link } = useChartHref()(show)
  return (
    <ShowLink show={{ title: show.title, ...link }}>
      <PressableScale
        size="tile"
        style={{ width }}
        accessibilityRole="button"
        accessibilityLabel={[label, show.title, show.author]
          .filter((part) => part !== "")
          .join(", ")}
        {...(onPress ? { onPress } : {})}
      >
        <Text
          variant="date"
          className="text-muted-foreground"
          numberOfLines={1}
          maxFontSizeMultiplier={TILE_MAX_SCALE}
        >
          {label}
        </Text>
        <Text
          variant="headline"
          numberOfLines={1}
          maxFontSizeMultiplier={TILE_MAX_SCALE}
        >
          {show.title}
        </Text>
        <Text
          variant="second"
          className="text-muted-foreground"
          numberOfLines={1}
          maxFontSizeMultiplier={TILE_MAX_SCALE}
        >
          {show.author}
        </Text>
        {/* The cover fills the wide picture from edge to edge, cut above and below. */}
        <View
          className="items-center justify-center overflow-hidden"
          style={{
            width,
            height,
            marginTop: SPACE.underCover,
            borderRadius: RADIUS.cover,
          }}
        >
          <Artwork
            uri={show.imageUrl}
            size={width}
            className="rounded-none border-0"
          />
        </View>
      </PressableScale>
    </ShowLink>
  )
}

/**
 * New's featured shows: the first of the top chart and one for each category Mo follows. Over each
 * wide picture stands what it is, the show's name in large thin words and who makes it. The next
 * one looks in at the right.
 */
export function FeaturedCards({ cards }: { cards: readonly FeaturedCard[] }) {
  const { inside } = useShelfFrame()
  const { width, height, gap, step } = useShelfTile("feature")
  const row = useRestingCard<ScrollViewInstance>(step)
  return (
    <ShelfRoom>
      <ScrollView
        {...row}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToAlignment="start"
        contentContainerStyle={{ ...inside, gap }}
      >
        {cards.map((card) => (
          <Card
            key={card.show.appleId}
            card={card}
            width={width}
            height={height}
          />
        ))}
      </ScrollView>
    </ShelfRoom>
  )
}

/** The featured shows' shape while the chart loads, so what is under them does not jump. */
export function FeaturedSkeleton() {
  const { inside } = useShelfFrame()
  const { width, height, gap } = useShelfTile("feature")
  const words = WORDS * useTileScale()
  return (
    <SkeletonGroup>
      <ShelfRoom>
        <View
          className="flex-row overflow-hidden"
          style={{
            height: words + SPACE.underCover + height,
            ...inside,
            gap,
          }}
        >
          {[0, 1, 2].map((card) => (
            <View key={card} style={{ width }}>
              <View className="justify-center gap-2" style={{ height: words }}>
                <Skeleton width="25%" height={10} radius={5} />
                <Skeleton width="70%" height={18} radius={9} />
                <Skeleton width="45%" height={12} radius={6} />
              </View>
              <View style={{ marginTop: SPACE.underCover }}>
                <Skeleton height={height} radius={RADIUS.cover} />
              </View>
            </View>
          ))}
        </View>
      </ShelfRoom>
    </SkeletonGroup>
  )
}
