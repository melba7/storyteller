// LOFI-FORK: the podcasts section's Home (see FORK.md).
//
// Pure rule for which sections Home shows, given whether the phone has a connection (see
// connectionStore.ts) and what data each section has.

/** The line Home shows under the refresh problem while there is no connection. */
export const OFFLINE_LINE = "You're offline. Showing what's on your phone."

/** What Home has to show, as counts. */
export type HomeData = {
  /** True once the followed shows are read and there are none. */
  empty: boolean
  /** Entries on the Up Next shelf. */
  shelf: number
  /** Downloaded episodes for the "On Your Phone" shelf. */
  onPhone: number
  topShows: number
  mightLike: number
  offline: boolean
}

export type HomeSections = {
  offlineLine: string | null
  emptyState: boolean
  upNext: boolean
  onPhone: boolean
  topShows: boolean
  mightLike: boolean
  /** Apple's charts and the category tiles, which need the network. */
  charts: boolean
}

/**
 * Offline, Home keeps what lives on the phone (Up Next, On Your Phone, your shows) and drops what
 * needs the network (suggestions, charts, categories). "No podcasts yet" is for a connected phone
 * with no shows and nothing to suggest.
 */
export function homeSections(data: HomeData): HomeSections {
  return {
    offlineLine: data.offline ? OFFLINE_LINE : null,
    emptyState: data.empty && data.mightLike === 0 && !data.offline,
    upNext: data.shelf > 0,
    onPhone: data.offline && data.onPhone > 0,
    topShows: data.topShows > 0,
    mightLike: !data.offline && data.mightLike > 0,
    charts: !data.offline,
  }
}
