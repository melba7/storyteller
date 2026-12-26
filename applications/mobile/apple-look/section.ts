// LOFI-FORK: which half the tabs show, Books or Podcasts (see docs/POLISH-DESIGN.md, FORK.md).
//
// The switch "Books | Podcasts" changes what all four tabs show. The half is kept in memory only:
// the app always opens on Podcasts.
import { useEffect, useState, useSyncExternalStore } from "react"

import { inTurn } from "./turns"

export type Section = "books" | "podcasts"

export interface Shown {
  section: Section
  /** The switch was touched: the tab one sees changes at once, the others in turn after it. */
  seenFirst: boolean
}

let shown: Shown = { section: "podcasts", seenFirst: false }
const listeners = new Set<() => void>()

const shownNow = () => shown

/** The half the tabs show now, for code that is no component. */
export function sectionNow(): Section {
  return shown.section
}

/**
 * Shows the other half in all tabs, at once. With `seenFirst` the tabs one does not see follow a
 * moment later, so the one that has the switch need not wait for them.
 */
export function showSection(section: Section, seenFirst = false): void {
  if (section === shown.section) return
  shown = { section, seenFirst }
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

/** The half that one tab shows. `seen` is whether it is the one in front, `was` what it had. */
export function halfOfTab(
  { section, seenFirst }: Shown,
  seen: boolean,
  was: Section,
): Section {
  return seen || !seenFirst ? section : was
}

/** The same for a tab's stack. A hidden tab changes in its turn, or at once when it is chosen. */
export function useTabSection(seen: boolean): Section {
  const now = useSyncExternalStore(subscribe, shownNow, shownNow)
  const [was, setWas] = useState(now.section)
  const half = halfOfTab(now, seen, was)
  if (half !== was) setWas(half)
  const { section } = now
  useEffect(
    () => (half === section ? undefined : inTurn(() => setWas(section))),
    [half, section],
  )
  return half
}
