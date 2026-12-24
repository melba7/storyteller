// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { FlatList, PixelRatio, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { Text } from "@/components/ui/text"
import {
  SHELF_GAP,
  SHELF_MAX_TEXT_SCALE,
  shelfHeight,
  shelfTextScale,
  shelfTileSize,
} from "@/modules/podcasts/homeLook"
import { badgeLabel } from "@/modules/podcasts/libraryView"
import { inkFor } from "@/modules/podcasts/playerSheet"
import {
  type PodcastHref,
  type previewHref,
} from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { PressableScale } from "./PressableScale"
import { ShelfRoom } from "./ShelfRoom"
import { ZoomLink } from "./ZoomLink"
import { useShelfFrame } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"

export type ShelfShow = {
  key: string
  imageUrl: string | null
  /** The bold line under the artwork. */
  title: string
  /** The grey line under that; none when empty. */
  caption: string
  /** A chart position, drawn in bold at the left above the title; none when absent. */
  rank?: number
  /** Unplayed episodes, on a badge at the artwork's top right; none at 0 or when absent. */
  unplayed?: number
  /** The show's page or its preview: the tile zooms into it. Without one, `onPress` opens it. */
  href?: PodcastHref | ReturnType<typeof previewHref>
  onPress?: () => void
}

/** The unplayed count over a tile's artwork. */
function UnplayedBadge({ count }: { count: number }) {
  const primary = useCSSVariable("--color-primary") as string
  const text = badgeLabel(count)
  if (text === "") return null
  return (
    <View className="bg-primary border-background absolute top-2 right-2 min-h-6 min-w-6 items-center justify-center rounded-full border-2 px-1.5">
      <Text
        className="text-[11px] leading-[14px] font-bold"
        // Not the theme's text on the accent: in dark, white on the light purple is hard to read.
        style={{ color: inkFor(primary), fontVariant: ["tabular-nums"] }}
        maxFontSizeMultiplier={1.2}
      >
        {text}
      </Text>
    </View>
  )
}

/**
 * A shelf of square artwork about 45% of the width across, rounded 10 pt, two lines under each.
 * A horizontal list: it draws a few tiles at first and more as it scrolls, and its fixed tile
 * length keeps the snapping exact.
 */
export function ShowShelf({ shows }: { shows: readonly ShelfShow[] }) {
  const { width, inside } = useShelfFrame()
  const size = shelfTileSize(width)
  const row = useRestingCard<FlatList<ShelfShow>>(size + SHELF_GAP)
  // The texts grow with the system text size, up to 1.2 times; the height follows, and is the
  // loading shelf's height, so the page does not jump when the shows arrive.
  const ranked = shows.some((show) => show.rank !== undefined)
  const height = shelfHeight(
    size,
    ranked,
    shelfTextScale(PixelRatio.getFontScale()),
  )
  return (
    <ShelfRoom>
      <FlatList
        {...row}
        style={{ height, flexGrow: 0 }}
        horizontal
        data={shows}
        keyExtractor={(show) => show.key}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToAlignment="start"
        contentContainerStyle={inside}
        ItemSeparatorComponent={() => <View style={{ width: SHELF_GAP }} />}
        getItemLayout={(_, index) => ({
          length: size,
          offset: inside.paddingLeft + index * (size + SHELF_GAP),
          index,
        })}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={5}
        renderItem={({ item: show }) => {
          const tile = (
            <PressableScale
              style={{ width: size }}
              accessibilityRole="button"
              accessibilityLabel={[
                show.rank === undefined ? "" : `Number ${show.rank}`,
                show.title,
                show.caption,
                show.unplayed ? `${show.unplayed} unplayed` : "",
              ]
                .filter((part) => part !== "")
                .join(", ")}
              {...(show.href ? {} : { onPress: show.onPress })}
            >
              <Artwork
                uri={show.imageUrl}
                size={size}
                className="rounded-[10px]"
              />
              <UnplayedBadge count={show.unplayed ?? 0} />
              <View className="mt-2">
                {show.rank === undefined ? null : (
                  <Text
                    maxFontSizeMultiplier={SHELF_MAX_TEXT_SCALE}
                    className="text-lg font-bold"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {show.rank}
                  </Text>
                )}
                <Text
                  maxFontSizeMultiplier={SHELF_MAX_TEXT_SCALE}
                  className={`text-lg ${show.rank === undefined ? "font-bold" : ""}`}
                  numberOfLines={1}
                >
                  {show.title}
                </Text>
                {show.caption ? (
                  <Text
                    maxFontSizeMultiplier={SHELF_MAX_TEXT_SCALE}
                    className="text-muted-foreground text-lg"
                    numberOfLines={1}
                  >
                    {show.caption}
                  </Text>
                ) : null}
              </View>
            </PressableScale>
          )
          return show.href ? <ZoomLink href={show.href}>{tile}</ZoomLink> : tile
        }}
      />
    </ShelfRoom>
  )
}
