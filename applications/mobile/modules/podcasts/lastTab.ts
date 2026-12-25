// LOFI-FORK: the podcasts section's last focused tab (see FORK.md).
//
// The player is a modal over the tabs, so its own route segments name no tab. The tab bar's
// layout tells this module which tab the listener is in, and the player builds its "Go to"
// links from it, so they open in that tab. The reader and a book's player, which lie over the
// tabs as well, do the same.

import { type TabGroup } from "./routes"

const TABS: readonly TabGroup[] = ["(home)", "(new)", "(library)", "(search)"]

let last: TabGroup | null = null
let inFront = false
let bare = false

/** Remember the tab the route segments are in; segments with no tab leave the last one. */
export function rememberTabFrom(segments: readonly string[]): void {
  const tab = TABS.find((name) => segments.includes(name))
  if (tab) last = tab
  inFront = segments.includes("podcasts")
  bare = segments.includes("(tabs)")
}

/** Whether the page in front is in the tabs or one of their sheets, and not a book's reader or player. */
export function tabsAreInFront(): boolean {
  return inFront
}

/** Whether nothing at all lies over the tabs: no sheet, no player and no reader. */
export function tabsAreBare(): boolean {
  return bare
}

/** Segments that `tabBase` and the href helpers read as "the last tab" (Home at first). */
export function lastTabSegments(): readonly string[] {
  return last ? [last] : []
}

export function resetLastTab(): void {
  last = null
  inFront = false
  bare = false
}
