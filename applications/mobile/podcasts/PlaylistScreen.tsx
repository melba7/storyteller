// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { ListMusic } from "lucide-react-native"
import { useCallback, useMemo } from "react"
import { FlatList, View } from "react-native"

import { Text } from "@/components/ui/text"
import { type StoredEpisode } from "@/modules/podcasts/library"
import {
  PLAYLIST_PAGE_LIMIT,
  followedOnly,
  pageCapped,
  rulePills,
} from "@/modules/podcasts/playlistRules"
import { playlistEditHref, pushOnce } from "@/modules/podcasts/routes"

import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { PlaylistMissing } from "./PlaylistMissing"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { SelectionBar, SelectionSpacer } from "./SelectionBar"
import { useShows } from "./hooks"
import { usePlaylist, useSmartEpisodes } from "./usePlaylists"
import { useSelection } from "./useSelection"
import { closeOpenRow } from "./useSwipeRow"

/** The key function closes over nothing, so the list always gets the same one. */
function episodeKey(episode: StoredEpisode) {
  return episode.id
}

/** One smart playlist: what its rules ask for, and the episodes they take, in its order. */
export function PlaylistScreen({ id }: { id: string }) {
  const router = useRouter()
  const segments = useSegments()
  const playlist = usePlaylist(id)
  const episodes = useSmartEpisodes(playlist.data)
  const shows = useShows()
  const selection = useSelection()
  const { begin } = selection
  const showById = useMemo(
    () => new Map((shows.data ?? []).map((show) => [show.id, show])),
    [shows.data],
  )
  const current = playlist.data
  // A show unfollowed since is not counted in the "N shows" pill.
  const pills = current
    ? rulePills(
        shows.data
          ? followedOnly(
              current.rules,
              shows.data.map((show) => show.id),
            )
          : current.rules,
      )
    : []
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
      {playlist.loading ? (
        <BelowBar>
          <RowsSkeleton episodes />
        </BelowBar>
      ) : !current ? (
        <BelowBar>
          <PlaylistMissing error={playlist.error} />
        </BelowBar>
      ) : (
        <FlatList<StoredEpisode>
          className="bg-background flex-1"
          onScrollBeginDrag={closeOpenRow}
          data={episodes.data ?? []}
          initialNumToRender={6}
          maxToRenderPerBatch={4}
          windowSize={7}
          keyExtractor={episodeKey}
          contentContainerClassName="px-safe-or-4 plus:px-safe-or-5"
          contentInsetAdjustmentBehavior="automatic"
          scrollsToTop={!selection.on}
          extraData={selection.selected}
          ListHeaderComponent={
            <>
              {selection.on ? <SelectionSpacer /> : null}
              <View
                className="flex-row flex-wrap gap-2 py-2"
                accessible
                accessibilityLabel={pills.join(", ")}
              >
                {pills.map((pill) => (
                  <View
                    key={pill}
                    className="bg-foreground/10 rounded-full px-3 py-1"
                  >
                    <Text className="text-sm">{pill}</Text>
                  </View>
                ))}
              </View>
            </>
          }
          ListEmptyComponent={
            episodes.loading ? undefined : (
              <EmptyState
                icon={ListMusic}
                {...(episodes.error
                  ? {
                      tone: "error" as const,
                      title: "Couldn't load the episodes",
                      body: episodes.error,
                    }
                  : {
                      title: "No episodes match",
                      body: "The pencil at the top changes what this playlist takes.",
                    })}
              />
            )
          }
          // The page reads only the first episodes, so Select All and its actions reach only these.
          ListFooterComponent={
            pageCapped(current.rules, episodes.data?.length ?? 0) ? (
              <Text className="text-muted-foreground py-6 text-center text-sm">
                {`Only the first ${PLAYLIST_PAGE_LIMIT} episodes are shown.`}
              </Text>
            ) : undefined
          }
          renderItem={renderItem}
          strictMode
        />
      )}
      <ScreenBar
        large
        title={current?.title ?? "Playlist"}
        right={
          <>
            <Stack.Toolbar.Button
              icon="checklist"
              hidden={!current}
              accessibilityLabel="Select episodes"
              onPress={() => begin()}
            />
            <Stack.Toolbar.Button
              icon="pencil"
              hidden={!current}
              accessibilityLabel="Edit the playlist"
              onPress={() =>
                current
                  ? pushOnce(router, playlistEditHref(segments, current.id))
                  : undefined
              }
            />
          </>
        }
      />
      {selection.on ? (
        <SelectionBar
          selection={selection}
          episodes={episodes.data ?? []}
          shows={showById}
        />
      ) : null}
    </>
  )
}
