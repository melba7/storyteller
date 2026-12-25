// LOFI-FORK: the speed and the sleep timer at the two sides of a player's buttons (see FORK.md).
import { type TapMenuEntry } from "@/modules/podcasts/tapMenuEntries"

/** What the button says in the player and in the long mini player, and the menu that opens from it. */
export interface SideLook {
  /** "1.2×", or what is left of the sleep timer ("24m"). Without words the timer has its moon. */
  text?: string | undefined
  /** What VoiceOver reads. */
  label: string
  /** The menu's entries as JSON, so that iOS is told only when they change. */
  entries: string
  onSelect: (id: string) => void
}

/** Entries with a line around them. */
export const menuSection = (id: string, entries: TapMenuEntry[]) => ({
  id,
  title: "",
  drawn: "section" as const,
  entries,
})
