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
 * How long the tab one sees waits after a switch from Books: its bar, the switch and a skeleton
 * slide in at once, and the page draws as the slide ends, not before it starts.
 */
export const SHOWN_AFTER_SLIDE_MS = 450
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
