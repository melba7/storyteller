// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { memo, useMemo } from "react"
import { FlatList, View, useWindowDimensions } from "react-native"

import { useWhenSeen } from "@/apple-look/useWhenSeen"
import { type ShelfEntry } from "@/modules/podcasts/home"
import { type Show } from "@/modules/podcasts/library"
import { upNextCardSize } from "@/modules/podcasts/pageFrame"
import { minuteNow, sameProps } from "@/modules/podcasts/sameProps"

import { ShelfRoom } from "./ShelfRoom"
import { UpNextCard } from "./UpNextCard"
import { useShelfFrame } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"

const GAP = 12

/** A card draws again only when what it shows changes. */
const Card = memo(UpNextCard, sameProps)

/**
 * Home's Up Next shelf: cards in a row that snaps card by card, the next one peeking in at
 * the right, a gutter (16 pt or the safe-area inset) at the left. A card is at most 300 pt wide.
 * A horizontal list: it draws the first cards and more as it scrolls.
 */
export function UpNextShelf({
  entries,
  showById,
}: {
  entries: readonly ShelfEntry[]
  showById: ReadonlyMap<string, Show>
}) {
  const { width: room, inside } = useShelfFrame()
  const window = useWhenSeen(useWindowDimensions())
  const { width, height } = upNextCardSize(room, window.height)
  // To the minute (the cards' words count in minutes), so the cards can skip a draw.
  const row = useRestingCard<FlatList<ShelfEntry>>(width + GAP)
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
        ItemSeparatorComponent={() => <View style={{ width: GAP }} />}
        getItemLayout={(_, index) => ({
          length: width,
          offset: inside.paddingLeft + index * (width + GAP),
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
          />
        )}
      />
    </ShelfRoom>
  )
}
