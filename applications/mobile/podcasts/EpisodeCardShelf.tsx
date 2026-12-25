// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { memo, useMemo } from "react"
import { FlatList, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { RADIUS } from "@/apple-look/look"
import { type ShelfEntry } from "@/modules/podcasts/home"
import { type Show } from "@/modules/podcasts/library"
import { type ListSource } from "@/modules/podcasts/listSource"
import { minuteNow, sameProps } from "@/modules/podcasts/sameProps"

import { EpisodeCard } from "./EpisodeCard"
import { ShelfRoom } from "./ShelfRoom"
import { useShelfFrame } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"
import { useShelfTile } from "./useTiles"

/** A card draws again only when what it shows changes. */
const Card = memo(EpisodeCard, sameProps)

/**
 * A shelf of Home's big cards, which rests card by card with the next one looking in at the right.
 * `from` is the list that the open phone shows beside an episode opened from here. A horizontal
 * list: it draws the first cards and more as it scrolls.
 */
export function EpisodeCardShelf({
  entries,
  showById,
  from,
}: {
  entries: readonly ShelfEntry[]
  showById: ReadonlyMap<string, Show>
  from: ListSource
}) {
  const { inside } = useShelfFrame()
  const { width, height, gap, step } = useShelfTile("card")
  const row = useRestingCard<FlatList<ShelfEntry>>(step)
  // To the minute (the cards' words count in minutes), so the cards can skip a draw.
  const now = minuteNow()
  const cards = useMemo(
    () => entries.filter((entry) => showById.has(entry.episode.showId)),
    [entries, showById],
  )
  return (
    <ShelfRoom>
      <FlatList
        {...row}
        style={{ height, flexGrow: 0 }}
        horizontal
        data={cards}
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
        initialNumToRender={2}
        windowSize={3}
        renderItem={({ item: entry }) => (
          <Card
            entry={entry}
            show={showById.get(entry.episode.showId)!}
            width={width}
            height={height}
            now={now}
            from={from}
          />
        )}
      />
    </ShelfRoom>
  )
}

/** The cards while they load: plain shapes of the same size. */
export function EpisodeCardsSkeleton() {
  const { inside } = useShelfFrame()
  const { width, height, gap } = useShelfTile("card")
  return (
    <SkeletonGroup>
      <ShelfRoom>
        <View className="flex-row overflow-hidden" style={{ ...inside, gap }}>
          {[0, 1, 2, 3].map((card) => (
            <Skeleton
              key={card}
              width={width}
              height={height}
              radius={RADIUS.card}
            />
          ))}
        </View>
      </ShelfRoom>
    </SkeletonGroup>
  )
}
