// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useMemo } from "react"

import {
  getPlaylist,
  itemCounts,
  listEntries,
  listPlaylists,
  smartEpisodes,
} from "@/modules/podcasts/dbPlaylists"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { LIBRARY_KEYS } from "@/modules/podcasts/libraryQuery"
import { type PlaylistEntry } from "@/modules/podcasts/manualPlaylist"
import {
  PLAYLIST_PAGE_LIMIT,
  serializeRules,
} from "@/modules/podcasts/playlistRules"
import { type Playlist } from "@/modules/podcasts/playlists"

import { type Query, useLibraryQuery } from "./hooks"
import { useDownloadedIds } from "./useDownloads"

export function usePlaylists(): Query<Playlist[]> {
  return useLibraryQuery(listPlaylists, LIBRARY_KEYS.playlists)
}

/** The playlist, or null when there is no playlist with this id. */
export function usePlaylist(id: string): Query<Playlist | null> {
  return useLibraryQuery(() => getPlaylist(id), `playlist:${id}`)
}

/**
 * The playlist for its page: while its own read runs, this playlist's row from the list of
 * playlists that Library holds already, so the page has its rows in the first frame. It is not in
 * `usePlaylist`, because the editor starts from a fresh read.
 */
export function usePagePlaylist(id: string): Query<Playlist | null> {
  const read = usePlaylist(id)
  const listed = usePlaylists().data?.find((playlist) => playlist.id === id)
  return useMemo(
    () =>
      read.loading && listed
        ? { data: listed, loading: false, error: null }
        : read,
    [read, listed],
  )
}

/**
 * The first episodes of a smart playlist, in its order, read again when the library changes. One that
 * asks what is on the phone is read again when a download ends or goes, too, and shows its rows
 * meanwhile.
 */
export function useSmartEpisodes(playlist: Playlist): Query<StoredEpisode[]> {
  const onPhone = useDownloadedIds()
  const { id, rules, sort } = playlist
  const asksPhone = rules.downloaded !== "any"
  const phone = asksPhone ? [...onPhone].join(",") : ""
  return useLibraryQuery(
    () => smartEpisodes(playlist, onPhone, PLAYLIST_PAGE_LIMIT),
    `smart:${id}:${serializeRules(rules)}:${sort}:${phone}`,
    { keepPrevious: asksPhone },
  )
}

/** A hand-filled playlist's episodes, in order. */
export function useEntries(playlistId: string): Query<PlaylistEntry[]> {
  return useLibraryQuery(
    () => listEntries(playlistId),
    `playlist-entries:${playlistId}`,
  )
}

/** How many items each hand-filled playlist holds, by playlist id. */
export function useItemCounts(): Query<Map<string, number>> {
  return useLibraryQuery(itemCounts, LIBRARY_KEYS.playlistItemCounts)
}
