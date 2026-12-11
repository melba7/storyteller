// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useSyncExternalStore } from "react"

import {
  isOffline,
  startConnection,
  subscribeConnection,
} from "@/modules/podcasts/connectionStore"
import { Podcasts } from "@/modules/podcasts/index"

/** True while the phone has no connection, as the native network monitor says. */
export function useOffline(): boolean {
  startConnection(Podcasts)
  return useSyncExternalStore(subscribeConnection, isOffline)
}
