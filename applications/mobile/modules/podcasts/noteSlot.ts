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
 * Which note the slot shows. Only one at a time: "Skipped ad" with Undo (it is gone in six
 * seconds, so it goes first), then the question, then the missed-ad note, then a plain notice, then the quiet ad
 * status line.
 */
export function noteToShow(present: {
  ask: boolean
  skipped: boolean
  missed: boolean
  notice: string | null
  status: string
}): NoteChoice {
  // "Skipped ad" lasts only six seconds, while the question lasts its whole stretch and shows after.
  if (present.skipped) return "skipped"
  if (present.ask) return "ask"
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

/**
 * Whether the slot keeps its height while it is empty. The upright player does, so nothing moves
 * when a note comes or goes. The side-by-side layout has no height to spare for the controls
 * column, and a panel over a short sheet needs it, so there the slot takes room only while a
 * note shows.
 */
export function slotKeepsHeight(compact: boolean): boolean {
  return !compact
}

/** The notes' buttons look 36 pt high. This makes them as easy to hit as the row they are in. */
export const NOTE_SLOP = { top: 4, bottom: 4 }

/**
 * Whether ad finding is at work right now. Only then it stands between the player's times. What
 * it came to, such as "3 ads found", stands at the head of the "…" menu.
 */
export const adFindingMoves = (line: string): boolean =>
  /^(Getting ready|Checking the start|Finding ads(?! stopped))/.test(line)
