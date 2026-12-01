// LOFI-FORK: the podcasts section's "For You" suggestions (see FORK.md).
//
// "For You" on New and "You Might Like" on Home are built first from the charts the phone
// already holds, of any age, so they are there at once and the shelves under them do not move
// when the network answers. A newer answer replaces them only when it differs.
import {
  type ForYouPick,
  type ForYouSuggestion,
  type FollowedShow,
  buildForYou,
} from "./categories"
import type { ChartShow } from "./charts"

/**
 * The suggestions made from the held charts, however old, or null when none of the picks has
 * a held chart (then there is nothing to draw yet, and the page waits for the network).
 */
export function buildFromHeld(
  picks: ForYouPick[],
  followed: FollowedShow[],
  held: (chart: string) => ChartShow[] | null,
): ForYouSuggestion[] | null {
  const charts = new Map<string, ChartShow[]>()
  for (const pick of picks) {
    const shows = held(pick.category.id)
    if (shows) charts.set(pick.category.id, shows)
  }
  return charts.size === 0 ? null : buildForYou(picks, charts, followed)
}

/** Whether two sets of suggestions draw the same shelves. */
export function sameSuggestions(
  a: readonly ForYouSuggestion[],
  b: readonly ForYouSuggestion[],
): boolean {
  return (
    a.length === b.length &&
    a.every((one, at) => {
      const other = b[at]
      return (
        other !== undefined &&
        one.category.id === other.category.id &&
        one.because === other.because &&
        one.shows.length === other.shows.length &&
        one.shows.every((show, i) => show.feedUrl === other.shows[i]?.feedUrl)
      )
    })
  )
}

// The suggestions built last and what they were made from, so a page that opens again starts
// from them.
let last: { key: string; suggestions: ForYouSuggestion[] } | null = null

/** Keeps the suggestions just built for the next page that asks. */
export function rememberForYou(
  key: string,
  suggestions: ForYouSuggestion[],
): void {
  last = { key, suggestions }
}

/** The suggestions last built for this key (see `forYouKey`), or null. */
export function lastForYou(key: string): ForYouSuggestion[] | null {
  return last && last.key === key ? last.suggestions : null
}

/** For tests: forget the last suggestions. */
export function forgetForYou(): void {
  last = null
}
