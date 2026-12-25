// LOFI-FORK: the podcasts section's Home (see FORK.md).
//
// Pure rule for which sections Home shows, given whether the phone has a connection (see
// connectionStore.ts) and what data each section has.

/** The line under Home's first heading while there is no connection. */
export const OFFLINE_LINE = "You're offline. Showing what's on your phone."

/** What Home has to show, as counts. */
export type HomeData = {
  offline: boolean
  /** True once the followed shows are read and there are none. */
  empty: boolean
  /** The newest unplayed episode of each show. */
  fresh: number
  /** Episodes that were started. */
  started: number
  /** Downloaded episodes, for "On Your Phone". */
  onPhone: number
  topShows: number
  /** Episodes in Up Next, the playing one included. */
  queue: number
  mightLike: number
}

export type HomeSections = {
  offlineLine: string | null
  emptyState: boolean
  onPhone: boolean
  newEpisodes: boolean
  continuePlaying: boolean
  topShows: boolean
  upNext: boolean
  mightLike: boolean
}

/**
 * Offline, Home leads with what is on the phone and drops what needs the network (suggestions).
 * "No podcasts yet" is for a connected phone with no shows and nothing to suggest.
 */
export function homeSections(data: HomeData): HomeSections {
  return {
    offlineLine: data.offline ? OFFLINE_LINE : null,
    emptyState: data.empty && data.mightLike === 0 && !data.offline,
    onPhone: data.offline && data.onPhone > 0,
    newEpisodes: data.fresh > 0,
    continuePlaying: data.started > 0,
    topShows: data.topShows > 0,
    upNext: data.queue > 0,
    mightLike: !data.offline && data.mightLike > 0,
  }
}
