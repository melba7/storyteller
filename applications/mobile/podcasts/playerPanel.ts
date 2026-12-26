// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useSyncExternalStore } from "react"

const PANELS = [
  "queue",
  "chapters",
  "notes",
  "bookmarks",
  "transcript",
] as const

/** What takes the artwork's place in the player, or the artwork. */
export type PlayerPanel = "art" | (typeof PANELS)[number]

/** What a menu or a link asks for ("podcasts/player?panel=queue"), or null. */
export const panelFrom = (
  asked: string | null | undefined,
): PlayerPanel | null => PANELS.find((panel) => panel === asked) ?? null

// Kept outside of the player's page, because the transcript, a page over it, changes it too: its
// Playing Next goes back to the player with the queue open.
let chosen: PlayerPanel | null = null
const listeners = new Set<() => void>()

/** Opens a panel or the picture. Null leaves it to the room there is (useShownPanel.ts). */
export function showPlayerPanel(panel: PlayerPanel | null) {
  if (panel === chosen) return
  chosen = panel
  for (const listener of [...listeners]) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** What one opened since the player opened, or null. */
export function useChosenPanel(): PlayerPanel | null {
  return useSyncExternalStore(subscribe, () => chosen)
}
