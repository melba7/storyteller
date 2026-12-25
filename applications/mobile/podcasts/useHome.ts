// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useMemo } from "react"

import { type ChartShow } from "@/modules/podcasts/charts"
import { homeSections } from "@/modules/podcasts/connection"
import {
  listShowDates,
  listShowPlays,
  listUpNextShelf,
} from "@/modules/podcasts/dbHome"
import {
  type ShelfEntry,
  mightLike,
  rankTopShows,
} from "@/modules/podcasts/home"
import { type Show } from "@/modules/podcasts/library"
import { LIBRARY_KEYS } from "@/modules/podcasts/libraryQuery"
import { onPhoneEntries } from "@/modules/podcasts/onPhone"

import { useForYou } from "./discoverHooks"
import {
  type Query,
  useEpisodesByIds,
  useLibraryQuery,
  useShowActivity,
  useShows,
} from "./hooks"
import { useOffline } from "./useConnection"
import { useFinishedDownloads } from "./useDownloads"
import { useUpNext } from "./useUpNext"

/** What Home's first two shelves show: episodes in progress, then the newest unplayed of each show. */
export function useUpNextShelf(): Query<ShelfEntry[]> {
  return useLibraryQuery(listUpNextShelf, LIBRARY_KEYS.upNextShelf)
}

/** "Your Top Shows": the followed shows ranked by recent listening (see `rankTopShows`). */
export function useTopShows(): Show[] {
  const shows = useShows().data
  const activity = useShowActivity().data
  const plays = useLibraryQuery(listShowPlays, LIBRARY_KEYS.showPlays).data
  return useMemo(
    () =>
      rankTopShows(
        shows ?? [],
        plays ?? new Map(),
        new Map(
          Object.entries(activity ?? {}).map(([id, a]) => [id, a.newestAt]),
        ),
      ),
    [shows, activity, plays],
  )
}

/** "You Might Like": one show after the other from each of the categories Mo follows most. */
export function useYouMightLike(): ChartShow[] {
  const suggestions = useForYou()
  return useMemo(() => mightLike(suggestions), [suggestions])
}

/** Each show's six newest episode dates, for "Updated Weekly" and the like. */
export function useShowDates(): ReadonlyMap<string, number[]> | undefined {
  return useLibraryQuery(listShowDates, LIBRARY_KEYS.showDates).data
}

/**
 * All that Home shows, and which of its sections there are (see `homeSections`). Without a
 * connection "On Your Phone" has every finished download, and the shelves under it leave those out.
 */
export function useHome() {
  const shows = useShows()
  const shelf = useUpNextShelf()
  const top = useTopShows()
  const dates = useShowDates()
  const suggested = useYouMightLike()
  const queue = useUpNext()
  const offline = useOffline()
  // Only finished downloads: the whole of Home must not draw again at every progress step.
  const downloads = useFinishedDownloads()
  const finished = useMemo(
    () => (offline ? downloads : []),
    [offline, downloads],
  )
  const downloaded = useEpisodesByIds(
    useMemo(() => finished.map((info) => info.episodeId), [finished]),
  ).data
  const showById = useMemo(
    () => new Map((shows.data ?? []).map((show) => [show.id, show])),
    [shows.data],
  )
  const { onPhone, fresh, started } = useMemo(() => {
    const saved = onPhoneEntries(finished, downloaded ?? [], new Set())
    const above = new Set(saved.map(({ episode }) => episode.id))
    const rest = (shelf.data ?? []).filter(
      ({ episode }) => !above.has(episode.id) && showById.has(episode.showId),
    )
    return {
      onPhone: saved,
      fresh: rest.filter((entry) => entry.kind === "new"),
      started: rest.filter((entry) => entry.kind === "resume"),
    }
  }, [finished, downloaded, shelf.data, showById])
  // A library that could not be read is not an empty one.
  const empty =
    !shows.loading && !shows.error && (shows.data ?? []).length === 0
  // A failed read must not leave the loading shapes up for ever.
  const loading =
    !empty && !shows.error && (shows.loading || (!shelf.data && !shelf.error))
  const has = homeSections({
    offline,
    empty,
    fresh: fresh.length,
    started: started.length,
    onPhone: onPhone.length,
    topShows: top.length,
    queue: queue.length,
    mightLike: suggested.length,
  })
  return {
    shows,
    showById,
    loading,
    has,
    onPhone,
    fresh,
    started,
    top,
    dates,
    queue,
    mightLike: suggested,
  }
}
