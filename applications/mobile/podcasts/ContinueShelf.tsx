// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { memo, useMemo } from "react"
import { FlatList, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { BUTTON, RADIUS, SPACE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { type ShelfEntry } from "@/modules/podcasts/home"
import { agoLabel, cardLabel } from "@/modules/podcasts/homeLook"
import { type Show } from "@/modules/podcasts/library"
import { sameProps } from "@/modules/podcasts/sameProps"

import { Artwork } from "./Artwork"
import { EpisodeEnd, EpisodePill } from "./EpisodeButtons"
import { useEpisodeMenu } from "./EpisodeMenu"
import { MenuPeek } from "./EpisodePeek"
import { PressableScale } from "./PressableScale"
import { ShelfRoom } from "./ShelfRoom"
import { useDownloadState } from "./useDownloads"
import { useMinuteNow } from "./useMinuteNow"
import { useShelfFrame, useShelfTile } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"
import { useTileScale } from "./useTileScale"

/** The side of the cover, and how far the words stand from it. */
const COVER = 90
const GAP = SPACE.besidePicture
/** The date, a title of two lines and what lies between them and the pill, at the plain size. */
const WORDS = 16.1 + 2 * 21.46 + 9

/** A row's height, the same for all of them: the cover's, or the words' over the pill. */
function useRowHeight() {
  const words = WORDS * useTileScale() + BUTTON.small
  return Math.ceil(Math.max(COVER, words))
}

/**
 * An episode that was started: its cover, when it was last heard, its title on up to two lines and
 * the pill that goes on with it, which shows how far it is and what is left.
 */
function ContinueRow({
  entry: { episode },
  show,
  width,
  height,
  now,
}: {
  entry: ShelfEntry
  show: Show
  width: number
  height: number
  now: number
}) {
  const menu = useEpisodeMenu(episode, show, { from: "history" })
  const picture = episode.imageUrl ?? show.imageUrl
  const heard = episode.lastPlayedAt ?? episode.publishedAt
  const line = heard === null ? show.title : agoLabel(heard, now)
  const download = useDownloadState(episode.id)
  const left = COVER + GAP
  return (
    <View style={{ width, height }}>
      <MenuPeek
        episode={episode}
        show={show}
        imageUrl={picture}
        from="history"
        menu={menu}
      >
        <PressableScale
          size="row"
          style={{ width, height, flexDirection: "row", gap: GAP }}
          accessibilityRole="button"
          accessibilityLabel={cardLabel(
            episode.title,
            show.title,
            line,
            download,
          )}
        >
          <Artwork uri={picture} size={COVER} />
          <View className="flex-1">
            <Text
              variant="date"
              className="text-muted-foreground"
              numberOfLines={1}
              maxFontSizeMultiplier={1.5}
            >
              {line}
            </Text>
            <Text variant="body" numberOfLines={2} maxFontSizeMultiplier={1.5}>
              {episode.title}
            </Text>
          </View>
        </PressableScale>
      </MenuPeek>
      <View
        className="absolute flex-row items-center"
        pointerEvents="box-none"
        style={{
          left,
          right: 0,
          bottom: (BUTTON.small - BUTTON.touch) / 2,
          height: BUTTON.touch,
        }}
      >
        <EpisodePill episode={episode} show={show} />
        <EpisodeEnd episode={episode} menu={menu} />
      </View>
    </View>
  )
}

/** A row draws again only when what it shows changes. */
const Row = memo(ContinueRow, sameProps)

/** "Continue Playing": the started episodes, the one heard last first, as rows side by side. */
export function ContinueShelf({
  entries,
  showById,
}: {
  entries: readonly ShelfEntry[]
  showById: ReadonlyMap<string, Show>
}) {
  const { inside } = useShelfFrame()
  const { width, gap, step } = useShelfTile("row")
  const row = useRestingCard<FlatList<ShelfEntry>>(step)
  const height = useRowHeight()
  const now = useMinuteNow()
  const started = useMemo(
    () => entries.filter((entry) => showById.has(entry.episode.showId)),
    [entries, showById],
  )
  return (
    <ShelfRoom>
      <FlatList
        {...row}
        // The touch area of the buttons reaches a little under the rows.
        style={{ height: height + 8, flexGrow: 0, marginBottom: -8 }}
        horizontal
        data={started}
        keyExtractor={(entry) => entry.episode.id}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToAlignment="start"
        contentContainerStyle={inside}
        ItemSeparatorComponent={() => <View style={{ width: gap }} />}
        getItemLayout={(_, index) => ({
          length: width,
          offset: inside.paddingLeft + index * step,
          index,
        })}
        initialNumToRender={3}
        windowSize={3}
        renderItem={({ item: entry }) => (
          <Row
            entry={entry}
            show={showById.get(entry.episode.showId)!}
            width={width}
            height={height}
            now={now}
          />
        )}
      />
    </ShelfRoom>
  )
}

/** The rows while they load. */
export function ContinueSkeleton() {
  const { inside } = useShelfFrame()
  const { width, gap } = useShelfTile("row")
  const height = useRowHeight()
  return (
    <SkeletonGroup>
      <ShelfRoom>
        <View
          className="flex-row overflow-hidden"
          style={{ height, ...inside, gap }}
        >
          {[0, 1, 2].map((row) => (
            <View key={row} className="flex-row" style={{ width, gap: GAP }}>
              <Skeleton
                width={COVER}
                height={COVER}
                radius={RADIUS.smallCover}
              />
              <View className="flex-1 gap-2 pt-1">
                <Skeleton width="30%" height={10} radius={5} />
                <Skeleton width="90%" height={13} radius={6} />
                <Skeleton width="60%" height={13} radius={6} />
              </View>
            </View>
          ))}
        </View>
      </ShelfRoom>
    </SkeletonGroup>
  )
}
