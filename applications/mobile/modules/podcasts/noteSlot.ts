// LOFI-FORK: the podcasts section's player screen (see FORK.md).
//
// The player's one place for notes, between the two times under the track: which of them shows.

/** The most the notes' text grows with the listener's text size, so its row still holds it. */
export const NOTE_MAX_SCALE = 1.2

export type NoteChoice =
  | "ask"
  | "skipped"
  | "missed"
  | "notice"
  | "status"
  | "none"

/**
 * Which note shows. Only one at a time: "Skipped ad" with Undo (it is gone in six seconds, so it
 * goes first), then the question, then the missed-ad note, then a plain notice, then the quiet ad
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

/**
 * Whether ad finding is at work right now. Only then it stands between the player's times. What
 * it came to, such as "3 ads found", stands at the head of the "…" menu.
 */
export const adFindingMoves = (line: string): boolean =>
  /^(Getting ready|Checking the start|Finding ads(?! stopped))/.test(line)
