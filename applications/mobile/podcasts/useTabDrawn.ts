// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useIsFocused } from "expo-router"
import { useEffect, useState } from "react"

import type { TabGroup } from "@/modules/podcasts/routes"
import { backgroundDrawDelay, drawnNow } from "@/modules/podcasts/tabWarm"

/**
 * Whether a tab's page draws yet (see modules/podcasts/tabWarm.ts). Until then the tab shows its
 * bar and the switch (podcasts/TabWaiting.tsx). The tab one sees draws with the first frame. One
 * behind another draws once the phone has a moment, or at once when it is chosen.
 */
export function useTabDrawn(tab: TabGroup): boolean {
  const seen = useIsFocused()
  const [drawn, setDrawn] = useState(seen)
  const now = drawnNow(drawn, seen)
  if (now !== drawn) setDrawn(true)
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
  return now
}
