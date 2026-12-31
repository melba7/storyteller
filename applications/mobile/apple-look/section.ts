// LOFI-FORK: which half the tabs show, Books or Podcasts (see docs/POLISH-DESIGN.md, FORK.md).
//
// The switch "Books | Podcasts" changes what the Home tab shows. Books has that tab alone, and the
// other three stay Podcasts' (apple-look/TabHalf.tsx). The half is kept in memory only: the app
// always opens on Podcasts.
import { useSyncExternalStore } from "react"

export type Section = "books" | "podcasts"

let shown: Section = "podcasts"
const listeners = new Set<() => void>()

/** The half the tabs show now, for code that is no component. */
export function sectionNow(): Section {
  return shown
}

/** Shows the other half, at once. */
export function showSection(section: Section): void {
  if (section === shown) return
  shown = section
  for (const listener of [...listeners]) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The half the tabs show. */
export function useSection(): Section {
  return useSyncExternalStore(subscribe, sectionNow, sectionNow)
}
