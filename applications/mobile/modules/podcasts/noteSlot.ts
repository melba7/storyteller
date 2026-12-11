// LOFI-FORK: the podcasts section's player screen (see FORK.md).
//
// The player's one slot for notes between the seek bar and the transport row: which of the
// notes shows, and how tall the slot is, so nothing around it moves when a note comes or goes.

/** The most the notes' text grows with the listener's text size, so the fixed slot still fits. */
export const NOTE_MAX_SCALE = 1.2

/** The padding of a two-line note, top and bottom together. */
const NOTE_PADDING = 16
/** Two lines of 14 pt note text at line height 20. */
const NOTE_TEXT = 40

export type NoteChoice =
  | "ask"
  | "skipped"
  | "missed"
  | "notice"
  | "status"
  | "none"

/**
 * Which note the slot shows. Only one at a time: the question (it needs an answer), then
 * "Skipped ad" with Undo, then the missed-ad note, then a plain notice, then the quiet ad
 * status line.
 */
export function noteToShow(present: {
  ask: boolean
  skipped: boolean
  missed: boolean
  notice: string | null
  status: string
}): NoteChoice {
  if (present.ask) return "ask"
  if (present.skipped) return "skipped"
  if (present.missed) return "missed"
  if (present.notice !== null && present.notice !== "") return "notice"
  if (present.status !== "") return "status"
  return "none"
}

/** The slot's height for the text size: room for the tallest note, a two-line one. */
export function noteSlotHeight(fontScale: number): number {
  const scale = Math.min(NOTE_MAX_SCALE, Math.max(1, fontScale))
  return Math.ceil(NOTE_PADDING + NOTE_TEXT * scale)
}
