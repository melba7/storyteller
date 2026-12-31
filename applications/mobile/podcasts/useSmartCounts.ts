// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useMemo } from "react"

import { smartCounts } from "@/modules/podcasts/dbPlaylists"
import { smartCountsKey } from "@/modules/podcasts/libraryQuery"
import { filterDownloaded } from "@/modules/podcasts/playlistRules"
import { type Playlist } from "@/modules/podcasts/playlists"

import { useLibraryQuery } from "./hooks"
import { useDownloadedIds } from "./useDownloads"

/** How many episodes each smart playlist takes, by its id. A playlist is missing until it is counted. */
export function useSmartCounts(
  playlists: readonly Playlist[] | undefined,
): ReadonlyMap<string, number> {
  const onPhone = useDownloadedIds()
  const smart = useMemo(
    () => (playlists ?? []).filter(({ kind }) => kind === "smart"),
    [playlists],
  )
  const found = useLibraryQuery(
    () => smartCounts(smart),
    smartCountsKey(smart),
  ).data
  return useMemo(
    () =>
      new Map(
        smart.flatMap(({ id, rules }, index) => {
          const count = found?.[index]
          if (count === undefined || typeof count === "number")
            return count === undefined ? [] : [[id, count]]
          return [[id, filterDownloaded(count, rules, onPhone).length]]
        }),
      ),
    [smart, found, onPhone],
  )
}
