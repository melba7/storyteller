// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useSyncExternalStore } from "react"

/** What takes the artwork's place in the player. */
export type PlayerPanel = "art" | "queue" | "chapters" | "notes" | "bookmarks"

// Kept outside of the player's page, because the transcript, a page over it, changes it too: its
// Playing Next goes back to the player with the queue open.
let shown: PlayerPanel = "art"
const listeners = new Set<() => void>()

export function showPlayerPanel(panel: PlayerPanel) {
  if (panel === shown) return
  shown = panel
  for (const listener of [...listeners]) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function usePlayerPanel(): PlayerPanel {
  return useSyncExternalStore(subscribe, () => shown)
}
