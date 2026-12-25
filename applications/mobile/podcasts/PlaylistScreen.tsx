// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { ListMusic } from "lucide-react-native"
import { useMemo } from "react"

import { Text } from "@/components/ui/text"
import { fourCovers } from "@/modules/podcasts/playlistLook"
import {
  PLAYLIST_PAGE_LIMIT,
  followedOnly,
  pageCapped,
  rulesUnderTitle,
} from "@/modules/podcasts/playlistRules"
import { type Playlist } from "@/modules/podcasts/playlists"
import { playlistEditHref, pushOnce } from "@/modules/podcasts/routes"

import { EpisodeListScreen } from "./EpisodeListScreen"
import { type Beside } from "./ListPage"
import { PlaylistCover } from "./PlaylistCover"
import { playAll } from "./playAll"
import { useSmartEpisodes } from "./usePlaylists"
import { useShowMap } from "./useShowMap"

/** One smart playlist: what its rules ask for, and the episodes they take, in its order. */
export function PlaylistScreen({
  playlist,
  beside,
}: {
  playlist: Playlist
  beside?: Beside | undefined
}) {
  const router = useRouter()
  const segments = useSegments()
  const episodes = useSmartEpisodes(playlist)
  const shows = useShowMap()
  const covers = useMemo(
    () =>
      fourCovers(
        (episodes.data ?? []).map(
          ({ showId }) => shows.get(showId)?.imageUrl ?? null,
        ),
      ),
    [episodes.data, shows],
  )
  function edit() {
    pushOnce(router, playlistEditHref(segments, playlist.id))
  }
  function play() {
    const entries = (episodes.data ?? []).flatMap((episode) => {
      const show = shows.get(episode.showId)
      return show ? [{ episode, show, inLibrary: true }] : []
    })
    void playAll(entries)
  }
  return (
    <EpisodeListScreen
      source={`playlist:${playlist.id}`}
      title={playlist.title}
      episodes={episodes}
      beside={beside}
      picture={<PlaylistCover covers={covers} />}
      // A show unfollowed since is not counted in "3 shows".
      words={rulesUnderTitle(
        shows.size > 0
          ? followedOnly(playlist.rules, [...shows.keys()])
          : playlist.rules,
        playlist.title,
      )}
      onPlay={play}
      empty={{
        icon: ListMusic,
        title: "No Episodes Match",
        body: "Change what this playlist takes, or wait for new episodes.",
        action: { label: "Edit Playlist", onPress: edit },
      }}
      menu={[
        <Stack.Toolbar.MenuAction
          key="edit"
          icon="slider.horizontal.3"
          onPress={edit}
        >
          Edit Playlist
        </Stack.Toolbar.MenuAction>,
      ]}
      // The page reads only the first episodes, so Select All and its actions reach only these.
      footer={
        pageCapped(playlist.rules, episodes.data?.length ?? 0) ? (
          <Text
            variant="caption"
            className="text-muted-foreground py-6 text-center"
          >
            {`Only the first ${PLAYLIST_PAGE_LIMIT} episodes are shown.`}
          </Text>
        ) : undefined
      }
    />
  )
}
