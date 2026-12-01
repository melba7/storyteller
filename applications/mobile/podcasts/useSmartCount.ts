// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useMemo } from "react"

import { smartEpisodeIds } from "@/modules/podcasts/dbPlaylists"
import {
  filterDownloaded,
  serializeRules,
} from "@/modules/podcasts/playlistRules"
import { type Playlist } from "@/modules/podcasts/playlists"

import { useLibraryQuery } from "./hooks"
import { useDownloadedIds } from "./useDownloads"

/**
 * How many episodes a smart playlist takes, read from their ids alone so the rows of the
 * Library do not load every episode with its notes. Undefined until it is read.
 */
export function useSmartCount(
  playlist: Playlist | null | undefined,
): number | undefined {
  const onPhone = useDownloadedIds()
  const key = playlist
    ? `smart-count:${playlist.id}:${serializeRules(playlist.rules)}:${playlist.sort}`
    : "smart-count:none"
  const found = useLibraryQuery(
    () => (playlist ? smartEpisodeIds(playlist) : Promise.resolve([])),
    key,
  )
  return useMemo(() => {
    if (!playlist || !found.data) return undefined
    return filterDownloaded(found.data, playlist.rules, onPhone).length
  }, [found.data, playlist, onPhone])
}
