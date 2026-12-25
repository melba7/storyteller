// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useCallback, useMemo, useState, useSyncExternalStore } from "react"

import { followUpNew } from "@/modules/podcasts/automaticRun"
import { refreshShow } from "@/modules/podcasts/dbFeeds"
import {
  type EpisodeListItem,
  arrangeEpisodes,
} from "@/modules/podcasts/episodeList"
import {
  type EpisodeFilter,
  filterEpisodes,
} from "@/modules/podcasts/episodeRowLook"
import { readableError } from "@/modules/podcasts/nativeError"
import { showLists } from "@/modules/podcasts/showListState"

import { type ShowFound, useShowSearch } from "./ShowSearch"
import { useEpisodes, useHeldWhileLeaving, usePageShow } from "./hooks"
import { useDownloadedIds } from "./useDownloads"

/** A row of a show's list: the arranged episodes, or while searching what was found. */
export type ShowItem =
  | EpisodeListItem
  | ({ kind: "found"; key: string } & ShowFound)

/**
 * Everything a show's list is made of. The show's page and the list beside one of its episodes have
 * the same filter and the same words in the field (modules/podcasts/showListState.ts). With
 * `leaving` it keeps what it has: the show is being removed, and its page slides away.
 */
export function useShowList(id: string, leaving = false) {
  const show = useHeldWhileLeaving(usePageShow(id), leaving)
  const episodes = useHeldWhileLeaving(useEpisodes(id), leaving)
  const downloaded = useDownloadedIds()
  const { filter, term } = useSyncExternalStore(
    useCallback((tell: () => void) => showLists.subscribe(id, tell), [id]),
    () => showLists.get(id),
  )
  const [refreshing, setRefreshing] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const searching = term.trim() !== ""
  const found = useShowSearch(term, episodes.data)

  const view = show.data?.settings
  const items = useMemo(() => {
    if (!view) return []
    return arrangeEpisodes(
      filterEpisodes(episodes.data ?? [], filter, downloaded),
      // The Archived filter has to see the archived episodes the view hides.
      filter === "archived" ? { ...view, showArchived: true } : view,
    )
  }, [episodes.data, view, filter, downloaded])
  const rows = useMemo<ShowItem[]>(
    () =>
      searching
        ? found.results.map((hit) => ({
            kind: "found" as const,
            key: `found:${hit.episode.id}`,
            ...hit,
          }))
        : items,
    [searching, found.results, items],
  )

  async function refresh() {
    setRefreshing(true)
    setProblem(null)
    try {
      await followUpNew(await refreshShow(id, { force: true }))
    } catch (cause) {
      setProblem(readableError(cause))
    } finally {
      setRefreshing(false)
    }
  }

  return {
    show,
    episodes,
    rows,
    /** The arranged episodes without the search, for "Select all". */
    items,
    found,
    searching,
    term,
    filter,
    onTerm: (next: string) => showLists.set(id, { term: next }),
    onFilter: (next: EpisodeFilter) => showLists.set(id, { filter: next }),
    refreshing,
    refresh,
    problem,
    setProblem,
  }
}

export type ShowList = ReturnType<typeof useShowList>
