// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useEffect, useState } from "react"

import { FIRST_SHELVES, nextShelfCount } from "@/modules/podcasts/shelfSteps"

/**
 * How many of `total` shelves to draw by now: a few with the first frame, the rest in small
 * steps once that frame is up, so a touch is answered in between.
 */
export function useShelfSteps(total: number) {
  const [drawn, setDrawn] = useState(FIRST_SHELVES)
  useEffect(() => {
    if (drawn >= total) return
    const idle = requestIdleCallback(
      () => setDrawn((now) => nextShelfCount(now, total)),
      { timeout: 300 },
    )
    return () => cancelIdleCallback(idle)
  }, [drawn, total])
  return drawn
}
