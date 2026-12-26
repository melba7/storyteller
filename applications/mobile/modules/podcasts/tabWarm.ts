// LOFI-FORK: the tabs one does not see yet draw after the one that one sees (see FORK.md).
//
// The native tab bar draws all four tabs as soon as the app starts, and the switch
// "Books | Podcasts" gives all four another first page. The tab one sees draws at once; the
// others wait until it stands, and then draw one at a time.
import type { TabGroup } from "./routes"

/** About how long the page one sees needs until it stands, with a margin. */
export const SEEN_FIRST_MS = 700
/** The pause between two hidden tabs, so each one draws in a moment of its own. */
const BETWEEN_TABS_MS = 300
const ORDER: readonly TabGroup[] = ["(home)", "(new)", "(library)", "(search)"]

/** How long a tab that is behind another waits before it draws anyway. */
export function backgroundDrawDelay(tab: TabGroup): number {
  return SEEN_FIRST_MS + ORDER.indexOf(tab) * BETWEEN_TABS_MS
}

/** Whether a tab is drawn now: once seen, or once its wait is over, it stays drawn. */
export function drawnNow(drawn: boolean, seen: boolean): boolean {
  return drawn || seen
}
