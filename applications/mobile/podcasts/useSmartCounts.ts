// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useMemo } from "react"

import { smartEpisodeIds } from "@/modules/podcasts/dbPlaylists"
import { smartCountKey } from "@/modules/podcasts/libraryQuery"
import { filterDownloaded } from "@/modules/podcasts/playlistRules"
import { type Playlist } from "@/modules/podcasts/playlists"

import { useLibraryQuery } from "./hooks"
import { useDownloadedIds } from "./useDownloads"

/**
 * How many episodes each smart playlist takes, by its id. One read for all of them, of the ids
 * alone, so the Library does not load every episode with its notes. A playlist is missing until it
 * is counted.
 */
export function useSmartCounts(
  playlists: readonly Playlist[] | undefined,
): ReadonlyMap<string, number> {
  const onPhone = useDownloadedIds()
  const smart = useMemo(
    () => (playlists ?? []).filter(({ kind }) => kind === "smart"),
    [playlists],
  )
  const key = smart.map(smartCountKey).join(" ")
  const found = useLibraryQuery(
    () => Promise.all(smart.map((playlist) => smartEpisodeIds(playlist))),
    key === "" ? "smart-count:none" : key,
  ).data
  return useMemo(
    () =>
      new Map(
        smart.flatMap(({ id, rules }, index) => {
          const ids = found?.[index]
          return ids ? [[id, filterDownloaded(ids, rules, onPhone).length]] : []
        }),
      ),
    [smart, found, onPhone],
  )
}
