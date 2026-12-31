// LOFI-FORK: the podcasts section's routes (see FORK.md).
//
// The section has four tabs (Home, New, Library, Search), each with its own stack. Every detail
// screen (a show, an episode, a playlist, the queue...) exists in all four stacks, so opening
// one stays in the tab you are in, and the link names that tab's group. The account sheet is a
// separate stack over the tabs.

import { type ListSource } from "./listSource"

export type TabGroup = "(home)" | "(new)" | "(library)" | "(search)"

const TABS: readonly TabGroup[] = ["(home)", "(new)", "(library)", "(search)"]

/** Android has no tab bar for Books: there its pages lie over the book list, as upstream has them. */
export const HAS_TABS = process.env.EXPO_OS !== "android"

/** The tab's group when the screen is in New, Library or Search, else the Home tab's. */
export function tabBase(segments: readonly string[]): string {
  const tab = TABS.find((name) => segments.includes(name)) ?? "(home)"
  return `/podcasts/(tabs)/${tab}`
}

export type PodcastHref = {
  pathname: string
  params: { id: string; from?: string }
}

function withId(
  segments: readonly string[],
  path: string,
  id: string,
): PodcastHref {
  return { pathname: `${tabBase(segments)}/${path}/[id]`, params: { id } }
}

export function showHref(segments: readonly string[], id: string): PodcastHref {
  return withId(segments, "show", id)
}

/** A show's own settings, in the tab you are in. */
export function settingsHref(
  segments: readonly string[],
  id: string,
): PodcastHref {
  return withId(segments, "show-settings", id)
}

/** An episode's page. `from` is the list it is opened from, which the open phone shows beside it. */
export function episodeHref(
  segments: readonly string[],
  id: string,
  from?: ListSource,
): PodcastHref {
  const { pathname } = withId(segments, "episode", id)
  return { pathname, params: from === undefined ? { id } : { id, from } }
}

/** A playlist's page (smart or hand-filled), in the tab you are in. */
export function playlistHref(
  segments: readonly string[],
  id: string,
): PodcastHref {
  return withId(segments, "playlist", id)
}

/** A smart playlist's rules editor (`id` is "new" for a new one). */
export function playlistEditHref(
  segments: readonly string[],
  id: string,
): PodcastHref {
  return withId(segments, "playlist-edit", id)
}

/** Every show of one publisher, in the tab you are in. */
export function publisherHref(segments: readonly string[], name: string) {
  return {
    pathname: `${tabBase(segments)}/publisher/[name]`,
    // Encoded once more, as in `previewHref`: a "%" in a name would be read as code.
    params: { name: encodeURIComponent(name) },
  }
}

/** The pages without a parameter, in the tab you are in. */
function page(name: string) {
  return (segments: readonly string[]): string => `${tabBase(segments)}/${name}`
}

export const downloadsHref = page("downloads")
export const historyHref = page("history")
export const bookmarksHref = page("bookmarks")
/** The queue page ("Up Next"): the queue, then the Home shelf's episodes. */
export const upNextHref = page("up-next")
/** Whether the page with these segments is the queue page. */
export const isUpNext = (segments: readonly string[]) =>
  segments.at(-1) === "up-next"
export const savedHref = page("saved")
export const latestHref = page("latest")
/** The followed shows' grid, with its layouts, orders and Arrange. */
export const showsHref = page("shows")
export const arrangeHref = page("arrange")

/**
 * A show read from its feed without saving it, in the tab you are in. A search result also
 * names its episode (guid, audio address, title) so the preview can point at it. The values are
 * encoded once here on top of the link's own encoding: the router parses the query once and
 * useLocalSearchParams decodes it once more, so one encoding alone would alter a value that
 * holds %20, %2F, %25 and the like. A tile that zooms into the preview also names its picture
 * (`image`), which the page shows while the feed is read.
 */
export function previewHref(
  segments: readonly string[],
  feedUrl: string,
  episode: {
    guid?: string | null
    audioUrl?: string | null
    title?: string | null
    image?: string | null
  } = {},
) {
  const params: {
    feed: string
    guid?: string
    audio?: string
    title?: string
    image?: string
  } = { feed: encodeURIComponent(feedUrl) }
  if (episode.guid) params.guid = encodeURIComponent(episode.guid)
  if (episode.audioUrl) params.audio = encodeURIComponent(episode.audioUrl)
  if (episode.title) params.title = encodeURIComponent(episode.title)
  if (episode.image) params.image = encodeURIComponent(episode.image)
  return { pathname: `${tabBase(segments)}/preview`, params }
}

/**
 * A category's chart. Categories are opened from New and from Search, so the link stays in
 * Search when you are there and is New's otherwise.
 */
export function categoryHref(id: string, segments: readonly string[] = []) {
  const tab = segments.includes("(search)") ? "(search)" : "(new)"
  return {
    pathname: `/podcasts/(tabs)/${tab}/category/[id]`,
    params: { id },
  }
}

/** The tab roots, for links that change tab. */
export const HOME_HREF = "/podcasts/(tabs)/(home)"
export const NEW_HREF = "/podcasts/(tabs)/(new)"
export const LIBRARY_HREF = "/podcasts/(tabs)/(library)"
export const SEARCH_HREF = "/podcasts/(tabs)/(search)"

/**
 * The transcript page: it covers the player (and everything else), so it
 * has no tab. It is opened through transcriptGate.ts.
 */
export const TRANSCRIPT_HREF = "/podcasts/transcript"

/** The account sheet (Settings) and the Stats page inside it. */
export const ACCOUNT_HREF = "/podcasts/account"
export const ACCOUNT_STATS_HREF = "/podcasts/account/stats"
/** The "Ad skipping results" page, also inside the account sheet. */
export const ACCOUNT_AD_RESULTS_HREF = "/podcasts/account/ad-results"

/**
 * One value of a route parameter. expo-router gives an array when a link repeats the
 * parameter: its first value is used. A string stays as it is, and anything else (the
 * parameter missing) is undefined.
 */
export function oneParam(value: unknown): string | undefined {
  const first: unknown = Array.isArray(value) ? value[0] : value
  return typeof first === "string" ? first : undefined
}

/** How long a second push of the same page is taken for a double tap. */
const DOUBLE_TAP_MS = 600

type PushTarget = string | { pathname: string; params?: object }

/** The same string for the same page, whatever order the parameters were written in. */
function hrefKey(href: PushTarget): string {
  if (typeof href === "string") return href
  const params = Object.entries(href.params ?? {}).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  )
  return `${href.pathname}?${JSON.stringify(params)}`
}

/**
 * When the finger made the press that is being answered, in milliseconds: by iOS's clock, which
 * starts with the phone, or by the time of day for a book on its shelf.
 */
let pressedAt: number | undefined

/** The answer to a press, given with the time of its finger. VoiceOver's press has none. */
export function timedPress<
  Press extends { nativeEvent: { timestamp?: number } },
>(answer: (press: Press) => void) {
  return (press: Press) => {
    pressedAt = press.nativeEvent.timestamp
    try {
      answer(press)
    } finally {
      pressedAt = undefined
    }
  }
}

let lastPush: {
  key: string
  at: number | undefined
  /** Rings 600 ms after the push, and is null from then on. */
  timer: ReturnType<typeof setTimeout> | null
} | null = null

/**
 * Opens a page like `router.push`, but drops a push of the same page that comes within 600 ms
 * of the last one, so a fast double tap on a row opens it once. It waits with a timer and does
 * not read the clock: a page that is slow to draw keeps the second tap waiting, and the timer
 * rings only after that. It does ring while iOS is slow to put the page on the screen, which
 * keeps the second tap waiting as well, so the time between two fingers counts too: `timedPress`
 * tells it.
 */
export function pushOnce<H extends PushTarget>(
  router: { push: (href: H) => void },
  href: H,
): void {
  const key = hrefKey(href)
  if (lastPush?.key === key) {
    // Before the last press lies only one that was timed by the other clock.
    const between = (pressedAt ?? Infinity) - (lastPush.at ?? 0)
    if (lastPush.timer || (between >= 0 && between < DOUBLE_TAP_MS)) return
  }
  if (lastPush?.timer) clearTimeout(lastPush.timer)
  const push = {
    key,
    at: pressedAt,
    timer: setTimeout(() => {
      push.timer = null
    }, DOUBLE_TAP_MS) as ReturnType<typeof setTimeout> | null,
  }
  lastPush = push
  router.push(href)
}
