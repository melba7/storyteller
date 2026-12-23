// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useIsFocused } from "expo-router"
import { useEffect, useState } from "react"

import type { TabGroup } from "@/modules/podcasts/routes"
import {
  AFTER_SLIDE_START_MS,
  SLIDE_FALLBACK_MS,
  backgroundDrawDelay,
  drawnNow,
  lastSwitch,
  onSlideStart,
  shownWaits,
} from "@/modules/podcasts/tabWarm"

/**
 * Whether a tab's page draws yet (see modules/podcasts/tabWarm.ts). Until then the tab shows its
 * bar and the switch (podcasts/TabWaiting.tsx). The tab one sees draws with the first frame at
 * launch, and a moment after the slide has started after the Books | Podcasts switch. One behind another draws
 * once the section has slid in and the phone has a moment, or at once when it is chosen.
 */
export function useTabDrawn(tab: TabGroup): boolean {
  const seen = useIsFocused()
  const [slide] = useState(() => seen && shownWaits(Date.now(), lastSwitch()))
  const [drawn, setDrawn] = useState(seen && !slide)
  const now = drawnNow(drawn, seen && !slide)
  if (now !== drawn) setDrawn(true)
  useEffect(() => {
    if (drawn || !slide) return
    let later: ReturnType<typeof setTimeout> | undefined
    const stop = onSlideStart(() => {
      later = setTimeout(() => setDrawn(true), AFTER_SLIDE_START_MS)
    })
    const anyway = setTimeout(() => setDrawn(true), SLIDE_FALLBACK_MS)
    return () => {
      stop()
      clearTimeout(anyway)
      if (later !== undefined) clearTimeout(later)
    }
  }, [drawn, slide])
  useEffect(() => {
    if (drawn || slide) return
    let idle: number | undefined
    const wait = setTimeout(() => {
      idle = requestIdleCallback(() => setDrawn(true), { timeout: 500 })
    }, backgroundDrawDelay(tab))
    return () => {
      clearTimeout(wait)
      if (idle !== undefined) cancelIdleCallback(idle)
    }
  }, [drawn, slide, tab])
  return now
}
