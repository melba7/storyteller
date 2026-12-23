// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { ScrollView, type ScrollViewInstance, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { Text } from "@/components/ui/text"
import { HEADER_FALLBACK } from "@/modules/podcasts/artworkTint"
import {
  type FeaturedCard,
  featuredCardSize,
} from "@/modules/podcasts/featured"
import { cardPalette, WORDS_FADE, wordsFade } from "@/modules/podcasts/homeLook"

import { Artwork } from "./Artwork"
import { useOpenPreview } from "./ChartRow"
import { PressableScale } from "./PressableScale"
import { ShelfRoom } from "./ShelfRoom"
import { useShelfFrame } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"
import { useArtworkColor } from "./useWash"

const GAP = 12
const RADIUS = 16

function Card({ card, size }: { card: FeaturedCard; size: number }) {
  const open = useOpenPreview()
  const { show } = card
  const color = useArtworkColor(
    { id: show.appleId, imageUrl: show.imageUrl, artworkColor: null },
    false,
  )
  const palette = cardPalette(color ?? HEADER_FALLBACK)
  return (
    <PressableScale
      style={{ width: size, height: size }}
      accessibilityRole="button"
      accessibilityLabel={`${card.label.toLowerCase()}, ${show.title}${show.author ? `, ${show.author}` : ""}`}
      onPress={() => open(show.feedUrl)}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: RADIUS,
          overflow: "hidden",
          backgroundColor: palette.background,
        }}
      >
        <Artwork
          uri={show.imageUrl}
          size={size}
          className="rounded-none border-0"
        />
        {/* The cover fades into its own colour above the words. */}
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            maxHeight: size,
            paddingHorizontal: 16,
            paddingTop: WORDS_FADE,
            paddingBottom: 16,
            backgroundImage: wordsFade(palette.background),
          }}
        >
          <Text
            className="text-[13px] font-semibold"
            style={{ color: palette.label }}
            numberOfLines={1}
          >
            {card.label}
          </Text>
          <Text
            className="mt-1 text-[26px] leading-8 font-bold"
            style={{ color: palette.text }}
            numberOfLines={2}
          >
            {show.title}
          </Text>
          {show.author ? (
            <Text
              className="mt-0.5 text-base"
              style={{ color: palette.text, opacity: 0.85 }}
              numberOfLines={1}
            >
              {show.author}
            </Text>
          ) : null}
        </View>
      </View>
    </PressableScale>
  )
}

/**
 * New's featured cards: a row that pages card by card, each a square filled by the
 * show's cover, whose lower part fades into its own colour under a grey caps label, the title
 * and the author. The next card peeks in at the right.
 */
export function FeaturedCards({ cards }: { cards: readonly FeaturedCard[] }) {
  const { width: room, inside } = useShelfFrame()
  const width = featuredCardSize(room)
  const row = useRestingCard<ScrollViewInstance>(width + GAP)
  return (
    <ShelfRoom>
      <ScrollView
        {...row}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToAlignment="start"
        contentContainerStyle={{ ...inside, gap: GAP }}
      >
        {cards.map((card) => (
          <Card key={card.show.appleId} card={card} size={width} />
        ))}
      </ScrollView>
    </ShelfRoom>
  )
}

/** The featured cards' shape while the chart loads, so what is under them does not jump. */
export function FeaturedSkeleton() {
  const { width: room, inside } = useShelfFrame()
  const size = featuredCardSize(room)
  return (
    <SkeletonGroup>
      <ShelfRoom>
        <View
          style={{
            height: size,
            flexDirection: "row",
            overflow: "hidden",
            ...inside,
            gap: GAP,
          }}
        >
          {[0, 1].map((index) => (
            <Skeleton key={index} width={size} height={size} radius={RADIUS} />
          ))}
        </View>
      </ShelfRoom>
    </SkeletonGroup>
  )
}
