// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { memo, useMemo } from "react"
import { FlatList, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { RADIUS } from "@/apple-look/look"
import { type CardEntry, NEXT_LIMIT, nextCards } from "@/modules/podcasts/home"
import { lyingCard } from "@/modules/podcasts/homeLook"
import { type UpNextItem } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { type ListSource } from "@/modules/podcasts/listSource"
import { sameProps } from "@/modules/podcasts/sameProps"

import { EpisodeCard } from "./EpisodeCard"
import { ShelfRoom } from "./ShelfRoom"
import { useEpisodesByIds } from "./hooks"
import { useMinuteNow } from "./useMinuteNow"
import { useShelfFrame, useShelfTile } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"

/** A card draws again only when what it shows changes. */
const Card = memo(EpisodeCard, sameProps)

const NOT_READ: readonly StoredEpisode[] = []

/** The size of a card: it stands, and lies on a phone on its side. */
function useCardTile() {
  const standing = useShelfTile("card")
  return lyingCard(useWindowFrame(), standing.gap) ?? standing
}

/**
 * Up Next on Home: its first episodes as big cards, in the queue's own order. The queue is known at
 * once, so the cards are there in the first frame, and what the library knows of them follows.
 */
export function NextCards({
  queue,
  showById,
}: {
  queue: readonly UpNextItem[]
  showById: ReadonlyMap<string, Show>
}) {
  const ids = useMemo(
    () => queue.slice(0, NEXT_LIMIT).map((item) => item.id),
    [queue],
  )
  const rows = useEpisodesByIds(ids).data ?? NOT_READ
  const entries = useMemo(
    () => nextCards(queue, rows, showById),
    [queue, rows, showById],
  )
  return (
    <EpisodeCardShelf entries={entries} showById={showById} from="up-next" />
  )
}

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
  entries: readonly CardEntry[]
  showById: ReadonlyMap<string, Show>
  from: ListSource
}) {
  const { inside } = useShelfFrame()
  const { width, height, gap, step } = useCardTile()
  const row = useRestingCard<FlatList<CardEntry>>(step)
  // To the minute (the cards' words count in minutes), so the cards can skip a draw.
  const now = useMinuteNow()
  const cards = useMemo(
    () =>
      entries.filter(
        ({ episode, queued }) => queued || showById.has(episode.showId),
      ),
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
            show={showById.get(entry.episode.showId) ?? null}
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
  const { width, height, gap } = useCardTile()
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
