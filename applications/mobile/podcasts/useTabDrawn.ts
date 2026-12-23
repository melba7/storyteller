// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useIsFocused } from "expo-router"
import { useEffect, useState } from "react"

import type { TabGroup } from "@/modules/podcasts/routes"
import {
  SHOWN_AFTER_SLIDE_MS,
  backgroundDrawDelay,
  drawnNow,
  lastSwitch,
  shownWaits,
} from "@/modules/podcasts/tabWarm"

/**
 * Whether a tab's page draws yet (see modules/podcasts/tabWarm.ts). Until then the tab shows its
 * bar and the switch (podcasts/TabWaiting.tsx). The tab one sees draws with the first frame at
 * launch, and as the slide ends after the Books | Podcasts switch. One behind another draws
 * once the section has slid in and the phone has a moment, or at once when it is chosen.
 */
export function useTabDrawn(tab: TabGroup): boolean {
  const seen = useIsFocused()
  const [slide] = useState(() => seen && shownWaits(Date.now(), lastSwitch()))
  const [drawn, setDrawn] = useState(seen && !slide)
  const now = drawnNow(drawn, seen && !slide)
  if (now !== drawn) setDrawn(true)
  useEffect(() => {
    if (drawn) return
    let idle: number | undefined
    const wait = setTimeout(
      () => {
        idle = requestIdleCallback(() => setDrawn(true), {
          timeout: slide ? 100 : 500,
        })
      },
      slide ? SHOWN_AFTER_SLIDE_MS : backgroundDrawDelay(tab),
    )
    return () => {
      clearTimeout(wait)
      if (idle !== undefined) cancelIdleCallback(idle)
    }
  }, [drawn, slide, tab])
  return now
}
