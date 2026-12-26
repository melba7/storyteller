// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { NavigationContext } from "expo-router/react-navigation"
import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"

import {
  getEpisode,
  getShow,
  listEpisodesByIds,
  listShowActivity,
  listShowEpisodes,
  listShows,
} from "@/modules/podcasts/db"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import {
  type KeyedQuery,
  LIBRARY_KEYS,
  type Query,
  afterFailedRead,
  afterRead,
  firstState,
  queryForKey,
  rememberRead,
  takeAhead,
} from "@/modules/podcasts/libraryQuery"
import { type ActivityByShow } from "@/modules/podcasts/libraryView"
import { readableError } from "@/modules/podcasts/nativeError"
import {
  gateOnFocus,
  getSnapshot,
  subscribe,
} from "@/modules/podcasts/screenChanges"

export type { Query }

/**
 * Reads from the library and reads again whenever the library changes (a show added,
 * refreshed or removed) or `key` changes. Right after `key` changes it is loading, unless
 * `keepPrevious` says the last key's rows may stay up until the new read ends (a list
 * whose ids just changed by one row). A screen that is not focused holds its re-read for the
 * library's changes until it is focused again.
 */
export function useLibraryQuery<T>(
  load: () => Promise<T>,
  key: string,
  { keepPrevious = false }: { keepPrevious?: boolean } = {},
): Query<T> {
  // Told of changes only while the app is in front (see screenChanges.ts). The first read is
  // the effect's, whatever the version, so a screen opened meanwhile still reads.
  // Nor while this screen is not the focused one. Outside a screen there is no navigation.
  const navigation = useContext(NavigationContext)
  const [changes] = useState(() =>
    gateOnFocus(
      { subscribe, getSnapshot },
      navigation && {
        isFocused: () => navigation.isFocused(),
        onFocus: (listener) => navigation.addListener("focus", listener),
      },
    ),
  )
  const version = useSyncExternalStore(changes.subscribe, changes.getSnapshot)
  // A read kept from before (another screen, or the warm-up at launch) shows at once.
  const [state, setState] = useState<KeyedQuery<T>>(() => firstState<T>(key))

  useEffect(() => {
    let current = true
    // The read may have begun while the finger was still on what opened this screen.
    const read = takeAhead<T>(key, version) ?? load()
    read.then(
      (data) => {
        // Only the newest read is kept: an older one finishing late must not replace it.
        if (!current) return
        rememberRead(key, data)
        setState((was) => afterRead(was, key, data))
      },
      (cause: unknown) => {
        // A screen already showing this key's rows keeps them rather than blank to an error.
        if (current) {
          setState((was) => afterFailedRead(was, key, readableError(cause)))
        }
      },
    )
    return () => {
      current = false
    }
    // `load` is a new function each render; `key` and the version say when to read again.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version])

  // Memoized so screens that depend on the query object do not re-run every render.
  return useMemo(
    () => (keepPrevious ? state : queryForKey(state, key)),
    [state, key, keepPrevious],
  )
}

/**
 * `query` as it was when `leaving` turned true, for a page that deletes what it shows and then
 * slides away. Without it the emptied library would draw "isn't there" over the 350 ms slide.
 */
export function useHeldWhileLeaving<T>(
  query: Query<T>,
  leaving: boolean,
): Query<T> {
  const last = useRef(query)
  if (!leaving) last.current = query
  return last.current
}

export function useShows(): Query<Show[]> {
  return useLibraryQuery(listShows, LIBRARY_KEYS.shows)
}

/** Each show's newest episode and unplayed count, for the library's order and badges. */
export function useShowActivity(): Query<ActivityByShow> {
  return useLibraryQuery(listShowActivity, LIBRARY_KEYS.showActivity)
}

/** The show, or null when the library has no show with this id. */
export function useShow(id: string): Query<Show | null> {
  return useLibraryQuery(() => getShow(id), `show:${id}`)
}

/**
 * The show for a page that opens from a list of shows: while its own read runs, this show's
 * row from the shows list the app already holds, so the page draws its header on the first
 * frame. It is not in `useShow`, because the show's settings screen starts from a fresh read.
 */
export function usePageShow(id: string): Query<Show | null> {
  const read = useShow(id)
  const listed = useShows().data?.find((show) => show.id === id)
  return useMemo(
    () =>
      read.loading && listed
        ? { data: listed, loading: false, error: null }
        : read,
    [read, listed],
  )
}

/** The show's episodes, newest first. */
export function useEpisodes(showId: string): Query<StoredEpisode[]> {
  return useLibraryQuery(() => listShowEpisodes(showId), `episodes:${showId}`)
}

export function useEpisode(id: string): Query<StoredEpisode | null> {
  return useLibraryQuery(() => getEpisode(id), `episode:${id}`)
}

const NO_IDS: readonly string[] = []

/**
 * The library's episodes with these ids (the Downloads list reads its titles from here). Removing a
 * download or moving an Up Next row keeps the list up while it reads again: `lookedFor` are the ids
 * that the episodes on screen were read for.
 */
export function useEpisodesByIds(
  ids: readonly string[],
): Query<StoredEpisode[]> & { lookedFor: readonly string[] } {
  const { data, loading, error } = useLibraryQuery(
    async () => ({ ids, episodes: await listEpisodesByIds(ids) }),
    `episodes-by-ids:${ids.join(",")}`,
    { keepPrevious: true },
  )
  return useMemo(
    () => ({
      data: data?.episodes,
      loading,
      error,
      lookedFor: data?.ids ?? NO_IDS,
    }),
    [data, loading, error],
  )
}
