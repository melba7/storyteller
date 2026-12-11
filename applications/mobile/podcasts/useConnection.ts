// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useEffect, useSyncExternalStore } from "react"

import { followUpNew } from "@/modules/podcasts/automaticRun"
import {
  isOffline,
  subscribeConnection,
} from "@/modules/podcasts/connectionStore"
import { refreshAllShows } from "@/modules/podcasts/dbFeeds"

/** How often an offline Home looks again for the connection, in milliseconds. */
const RECHECK_MS = 30_000

/** True while the phone looks offline (a refresh of the feeds found no connection). */
export function useOffline(): boolean {
  return useSyncExternalStore(subscribeConnection, isOffline)
}

/**
 * While offline, reads the feeds again every 30 seconds, so Home comes back by itself once the
 * connection does. Used once, by Home.
 */
export function useRecheckWhenOffline(offline: boolean) {
  useEffect(() => {
    if (!offline) return
    let busy = false
    const timer = setInterval(() => {
      if (busy) return
      busy = true
      refreshAllShows({ appleSync: false })
        .then(({ added }) => followUpNew(added))
        .catch(() => {})
        .finally(() => {
          busy = false
        })
    }, RECHECK_MS)
    return () => clearInterval(timer)
  }, [offline])
}
