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
