// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useIsFocused } from "expo-router"
import { useEffect, useState } from "react"

import type { TabGroup } from "@/modules/podcasts/routes"
import { backgroundDrawDelay, drawnNow } from "@/modules/podcasts/tabWarm"

/**
 * Whether a tab's first page draws yet (see modules/podcasts/tabWarm.ts). The tab one sees
 * draws with the first frame. One behind another draws once the section has slid in and the
 * phone has a moment, or at once when it is chosen, in the same frame.
 */
export function useTabDrawn(tab: TabGroup): boolean {
  const seen = useIsFocused()
  const [drawn, setDrawn] = useState(seen)
  if (drawnNow(drawn, seen) !== drawn) setDrawn(true)
  useEffect(() => {
    if (drawn) return
    let idle: number | undefined
    const wait = setTimeout(() => {
      idle = requestIdleCallback(() => setDrawn(true), { timeout: 500 })
    }, backgroundDrawDelay(tab))
    return () => {
      clearTimeout(wait)
      if (idle !== undefined) cancelIdleCallback(idle)
    }
  }, [drawn, tab])
  return drawnNow(drawn, seen)
}
