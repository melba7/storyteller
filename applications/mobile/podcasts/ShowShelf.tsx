// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { FlatList, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { RADIUS, SPACE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { type PodcastHref, type previewHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { PressableScale } from "./PressableScale"
import { ShelfRoom } from "./ShelfRoom"
import { ZoomLink } from "./ZoomLink"
import { useShelfFrame, useShelfTile } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"
import { TILE_MAX_SCALE, useTileScale } from "./useTileScale"

export type ShelfShow = {
  key: string
  imageUrl: string | null
  /** The line under the artwork. */
  title: string
  /** The grey line under that; none when empty. */
  caption: string
  /** A chart position, above the title; none when absent. */
  rank?: number
  /** The show's page or its preview: the tile zooms into it. Without one, `onPress` opens it. */
  href?: PodcastHref | ReturnType<typeof previewHref>
  onPress?: () => void
}

/** One line under a cover, as high as its text style is, and the space between two. */
const LINE = 17.88
const BETWEEN = 1

/** What stands under a cover: the show's name unless the cover says it all, and its rank over that. */
type Under = { names?: boolean; ranked?: boolean }

/** The shelf's exact height, which its loading shape shares, so that nothing moves. */
function useShelfHeight({ names = true, ranked = false }: Under) {
  const { height } = useShelfTile("show")
  const lines = 1 + Number(names) + Number(ranked)
  const words = lines * LINE * useTileScale() + (lines - 1) * BETWEEN
  return Math.ceil(height + SPACE.underCover + words)
}

/**
 * A shelf of covers with two lines under each: a show's name and a quiet line, and over them its
 * rank in a chart. Without `names` only the quiet line is written, as Apple does for the shows one
 * knows; VoiceOver reads the name. A horizontal list: it draws a few tiles at first and more as it
 * scrolls, and its fixed tile length keeps the snapping exact.
 */
export function ShowShelf({
  shows,
  names = true,
}: {
  shows: readonly ShelfShow[]
  names?: boolean
}) {
  const { inside } = useShelfFrame()
  const { width: size, gap, step } = useShelfTile("show")
  const row = useRestingCard<FlatList<ShelfShow>>(step)
  const height = useShelfHeight({
    names,
    ranked: shows.some((show) => show.rank !== undefined),
  })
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
        ItemSeparatorComponent={() => <View style={{ width: gap }} />}
        getItemLayout={(_, index) => ({
          length: size,
          offset: inside.paddingLeft + index * step,
          index,
        })}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={5}
        renderItem={({ item: show }) => {
          const tile = (
            <PressableScale
              size="tile"
              style={{ width: size }}
              accessibilityRole="button"
              accessibilityLabel={[
                show.rank === undefined ? "" : `Number ${show.rank}`,
                show.title,
                show.caption,
              ]
                .filter((part) => part !== "")
                .join(", ")}
              {...(show.href ? {} : { onPress: show.onPress })}
            >
              <Artwork
                uri={show.imageUrl}
                size={size}
                className="rounded-[6px] border-0"
              />
              <View style={{ marginTop: SPACE.underCover, gap: BETWEEN }}>
                {show.rank === undefined ? null : (
                  <Text
                    variant="cardTitle"
                    maxFontSizeMultiplier={TILE_MAX_SCALE}
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {show.rank}
                  </Text>
                )}
                {names ? (
                  <Text
                    variant="coverName"
                    maxFontSizeMultiplier={TILE_MAX_SCALE}
                    numberOfLines={1}
                  >
                    {show.title}
                  </Text>
                ) : null}
                {show.caption ? (
                  <Text
                    variant="caption"
                    maxFontSizeMultiplier={TILE_MAX_SCALE}
                    className="text-muted-foreground"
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

/** The room of a shelf that is not drawn yet. */
export function ShowShelfRoom(under: Under) {
  return <View style={{ height: useShelfHeight(under) }} />
}

/** A shelf of covers while it loads. */
export function ShowShelfSkeleton({ names = true, ranked = false }: Under) {
  const { inside } = useShelfFrame()
  const { width: size, gap } = useShelfTile("show")
  const height = useShelfHeight({ names, ranked })
  const line = LINE * useTileScale()
  const words = [ranked && "12%", names && "85%", "60%"].filter(
    (word) => word !== false,
  )
  return (
    <SkeletonGroup>
      <ShelfRoom>
        <View
          className="flex-row overflow-hidden"
          style={{ height, ...inside, gap }}
        >
          {[0, 1, 2, 3, 4].map((tile) => (
            <View key={tile} style={{ width: size }}>
              <Skeleton height={size} radius={RADIUS.cover} />
              <View style={{ marginTop: SPACE.underCover, gap: BETWEEN }}>
                {words.map((word) => (
                  <View
                    key={word}
                    className="justify-center"
                    style={{ height: line }}
                  >
                    <Skeleton
                      width={word as `${number}%`}
                      height={10}
                      radius={5}
                    />
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      </ShelfRoom>
    </SkeletonGroup>
  )
}
