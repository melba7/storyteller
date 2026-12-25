// LOFI-FORK: where one is in a transcript (see FORK.md).
//
// A fold moves the words from a page of their own into a panel beside the player and back, and each
// of the two draws a list of its own. What one looked for and the line at the top are kept here, so
// that the next list goes on where the one before was.
import { type TranscriptLine } from "./transcriptFormats"
import { searchLines } from "./transcriptLines"

export interface Place {
  /** The words that are looked for, and the line with them that one is at. */
  query: string
  current: number | null
  /** The list goes along with the voice. */
  following: boolean
  /** The line at the top. */
  top: number
}

export type TranscriptPlace = ReturnType<typeof createPlace>

/** `find`: words to look for from the start. */
export function createPlace(find: string) {
  let now: Place | null = null
  return {
    /** Where the list before was, else at the words that were asked for, else with the voice. */
    begin(lines: readonly TranscriptLine[]): Place {
      if (now === null) {
        const current = searchLines(lines, find)[0] ?? null
        now = {
          query: find,
          current,
          following: current === null,
          top: current ?? 0,
        }
      }
      return now
    },
    keep(next: Partial<Place>) {
      if (now) now = { ...now, ...next }
    },
    top: () => now?.top ?? 0,
  }
}
