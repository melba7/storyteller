// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import type { LucideIcon } from "lucide-react-native"
import { useCallback, useMemo } from "react"
import { FlatList } from "react-native"

import { type StoredEpisode } from "@/modules/podcasts/library"

import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { SelectionBar, SelectionSpacer } from "./SelectionBar"
import { type Query, useShows } from "./hooks"
import { useSelection } from "./useSelection"
import { closeOpenRow } from "./useSwipeRow"

/** The key function closes over nothing, so the list always gets the same one. */
function episodeKey(episode: StoredEpisode) {
  return episode.id
}

/**
 * A plain list of episodes with the multi-select bar (Saved and Latest Episodes): each one an
 * `EpisodeRow` with its artwork. Episodes whose show is no longer followed are left out.
 */
export function EpisodeListScreen({
  title,
  episodes,
  icon,
  emptyTitle,
  emptyBody,
}: {
  title: string
  episodes: Query<StoredEpisode[]>
  icon: LucideIcon
  emptyTitle: string
  emptyBody: string
}) {
  const shows = useShows()
  const selection = useSelection()
  const { begin } = selection
  const showById = useMemo(
    () => new Map((shows.data ?? []).map((show) => [show.id, show])),
    [shows.data],
  )
  const list = episodes.data ?? []
  // Everything the render function reads is in its list of dependencies, so the list keeps
  // the same one until the shows or the selection change.
  const renderItem = useCallback(
    ({ item }: { item: StoredEpisode }) => {
      const show = showById.get(item.showId)
      return show ? (
        <EpisodeRow artwork episode={item} show={show} selection={selection} />
      ) : null
    },
    [showById, selection],
  )
  return (
    <>
      {episodes.loading ? (
        <BelowBar>
          <RowsSkeleton episodes />
        </BelowBar>
      ) : (
        <FlatList<StoredEpisode>
          className="bg-background flex-1"
          onScrollBeginDrag={closeOpenRow}
          data={list}
          initialNumToRender={6}
          maxToRenderPerBatch={4}
          windowSize={7}
          keyExtractor={episodeKey}
          contentContainerClassName="px-safe-or-4 plus:px-safe-or-5"
          contentInsetAdjustmentBehavior="automatic"
          scrollsToTop={!selection.on}
          extraData={selection.selected}
          ListHeaderComponent={selection.on ? <SelectionSpacer /> : undefined}
          ListEmptyComponent={
            <EmptyState
              icon={icon}
              {...(episodes.error
                ? {
                    tone: "error" as const,
                    title: "Couldn't load the episodes",
                    body: episodes.error,
                  }
                : { title: emptyTitle, body: emptyBody })}
            />
          }
          renderItem={renderItem}
          strictMode
        />
      )}
      <ScreenBar
        large
        title={title}
        right={
          <Stack.Toolbar.Button
            icon="checklist"
            hidden={list.length === 0}
            accessibilityLabel="Select episodes"
            onPress={() => begin()}
          />
        }
      />
      {selection.on ? (
        <SelectionBar selection={selection} episodes={list} shows={showById} />
      ) : null}
    </>
  )
}
