// LOFI-FORK: the podcasts tabs one does not see yet draw after the section has slid in (see FORK.md).
//
// The native tab bar draws all four tabs as soon as the section opens, so the Books | Podcasts
// switch had to build Home, New, Library and Search before its slide could start. The tab one
// sees draws at once; the others wait until the slide is over, one at a time.
import type { TabGroup } from "./routes"

/** About how long the section takes to slide in over Books, with a margin. */
export const SLIDE_IN_MS = 700
/** The pause between two hidden tabs, so each one draws in a moment of its own. */
const BETWEEN_TABS_MS = 300
const ORDER: readonly TabGroup[] = ["(home)", "(new)", "(library)", "(search)"]

/** How long a tab that is behind another waits before it draws anyway. */
export function backgroundDrawDelay(tab: TabGroup): number {
  return SLIDE_IN_MS + ORDER.indexOf(tab) * BETWEEN_TABS_MS
}

/** Whether a tab is drawn now: once seen, or once its wait is over, it stays drawn. */
export function drawnNow(drawn: boolean, seen: boolean): boolean {
  return drawn || seen
}

/**
 * After a switch from Books the tab one sees slides in with its bar and switch, and draws its
 * page this long after the slide has started: the slide's start event comes before its first
 * frame is out, and a page begun before the slide held the slide up.
 */
export const AFTER_SLIDE_START_MS = 300
/** When no start of the slide is told, the page draws this long after the switch anyway. */
export const SLIDE_FALLBACK_MS = 1500
/** A switch longer ago than this is not the one opening the section now. */
const SWITCH_FRESH_MS = 1000

let switchedAt: number | null = null

/** Told by the Books | Podcasts switch as it opens Podcasts. */
export function podcastsSwitchedTo(now = Date.now()) {
  switchedAt = now
}

/** When the switch last opened Podcasts, or null. */
export function lastSwitch(): number | null {
  return switchedAt
}

/** Whether the tab one sees waits for the slide: only right after the switch, not at launch. */
export function shownWaits(now: number, switched: number | null): boolean {
  return switched !== null && now - switched < SWITCH_FRESH_MS
}

const slideWaiters = new Set<() => void>()

/** Told by the section's layout as its slide in over Books begins. */
export function slideStarted() {
  for (const waiter of [...slideWaiters]) waiter()
  slideWaiters.clear()
}

/** Calls `then` once at the next start of the slide; the returned function stops waiting. */
export function onSlideStart(then: () => void): () => void {
  slideWaiters.add(then)
  return () => slideWaiters.delete(then)
}
