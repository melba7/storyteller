// LOFI-FORK: the podcasts section's Home (see FORK.md).
//
// The one copy of "is the phone offline", set by the refresh of the feeds (see connection.ts).
import type { ConnectionNews } from "./connection"

let offline = false
const listeners = new Set<() => void>()

/** What a refresh found out; null changes nothing. */
export function reportConnection(news: ConnectionNews) {
  if (news === null) return
  const next = news === "offline"
  if (next === offline) return
  offline = next
  for (const listener of [...listeners]) listener()
}

export function isOffline(): boolean {
  return offline
}

export function subscribeConnection(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
