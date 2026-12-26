// LOFI-FORK: the podcasts section's Home (see FORK.md).
//
// Pure rule for which sections Home shows, given whether the phone has a connection (see
// connectionStore.ts) and what data each section has.

/** The line under Home's first heading while there is no connection. */
export const OFFLINE_LINE = "You’re offline. Showing what’s on your phone."

/** What Home has to show, as counts. */
export type HomeData = {
  offline: boolean
  /** The library's shelves are still read. */
  loading: boolean
  /** True once the followed shows are read and there are none. */
  empty: boolean
  /** Whether the queue was read. It nearly always is, before Home is opened. */
  queueRead: boolean
  /** Episodes in Up Next. */
  queue: number
  /** The newest unplayed episode of each show. */
  fresh: number
  /** Episodes that were started, without those that a shelf above has already. */
  started: number
  /** Downloaded episodes, for "On Your Phone". */
  onPhone: number
  topShows: number
  mightLike: number
}

/** The shelves there are, from the top. While something is read its shapes keep its place. */
export type HomeSections = {
  offlineLine: string | null
  emptyState: boolean
  onPhone: boolean
  upNext: boolean
  latest: boolean
  continuePlaying: boolean
  topShows: boolean
  mightLike: boolean
}

/**
 * Home begins with what plays next. Only while nothing is queued the newest episodes stand there,
 * which are on New anyway. Offline it leads with what is on the phone and drops what needs the
 * network (suggestions). "No Shows Yet" is for a connected phone that has nothing at all to show.
 */
export function homeSections(data: HomeData): HomeSections {
  const upNext = data.queue > 0 || (!data.queueRead && !data.empty)
  return {
    offlineLine: data.offline ? OFFLINE_LINE : null,
    emptyState:
      data.empty && data.queue + data.mightLike === 0 && !data.offline,
    onPhone: data.offline && data.onPhone > 0,
    upNext,
    latest: !upNext && (data.loading || data.fresh > 0),
    continuePlaying: data.loading || data.started > 0,
    topShows: data.loading || data.topShows > 0,
    mightLike: !data.offline && data.mightLike > 0,
  }
}
