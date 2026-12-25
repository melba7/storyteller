// LOFI-FORK: the podcasts section's full-screen player (see FORK.md).
//
// The words and numbers of the player's Skip ad button and the note it may leave. Pure, so they
// are tested without a screen.
import {
  type AdMark,
  SKIP_NOTE_MS,
  type SkipNote,
  formatClock,
  skipNoteText,
} from "./ads"

/** The word beside the symbol while an ad is being played. Otherwise the symbol stands alone. */
export const SKIP_AD_LABEL = "Skip Ad"

/** What a screen reader says for the button. */
export const SKIP_AD_ACCESSIBILITY =
  "Skip ad. Jumps past the ad that is playing."

/** What the note says when the phone knew no ad there and jumped ahead by itself. */
export const MISSED_AD_NOTE = "Jumped 30s. Missed ad noted."

/** The note on the screen. */
export type MissedAdNote = { text: string; shownAt: number }

/**
 * The note for the answer to a tap on Skip ad (`skipAdNow`): nothing when the phone knew the
 * ad or when nothing is loaded. For a known ad the player skips it like any other skip and
 * sends `onAdSkipped`, so the usual "Skipped ad" note and its Undo come from that event, and no
 * second note is made here.
 */
export function missedAdNote(
  answer: { to: number; known: boolean } | null,
  now: number,
): MissedAdNote | null {
  if (answer === null || answer.known) return null
  return { text: MISSED_AD_NOTE, shownAt: now }
}

/** Whether the note is still to be shown at `now`: as long as the skipped-ad note stays. */
export function missedAdNoteShown(
  note: MissedAdNote | null,
  now: number,
): boolean {
  return note !== null && now - note.shownAt < SKIP_NOTE_MS
}

/** Whether the playhead is in an ad, so that Skip ad has something to do. */
export function adPlaying(
  marks: readonly Pick<AdMark, "left" | "width">[],
  position: number,
  duration: number | null,
): boolean {
  if (duration === null || !(duration > 0)) return false
  const at = position / duration
  return marks.some((mark) => at >= mark.left && at < mark.left + mark.width)
}

/** So far a tap on Skip ad jumps where no ad is known, like Swift's `skipAdNow`. */
const MISSED_AD_SECONDS = 30
/** Two ads with less between them are left in one step. */
const JOINED_SECONDS = 1

/**
 * Where Skip ad goes while the player has not loaded its episode yet, as after a start of the app:
 * to the end of the ad that the playhead is in, or 30 seconds ahead.
 */
export function placeAfterAd(
  marks: readonly Pick<AdMark, "left" | "width">[],
  position: number,
  duration: number | null,
): number {
  if (duration === null || !adPlaying(marks, position, duration)) {
    return position + MISSED_AD_SECONDS
  }
  let end = position
  for (const mark of [...marks].sort((a, b) => a.left - b.left)) {
    if (mark.left * duration > end + JOINED_SECONDS) break
    end = Math.max(end, (mark.left + mark.width) * duration)
  }
  return end
}

/**
 * "Skipped a 33s ad", in the row between the track and the buttons. What is no plain ad, and the
 * last ad of the episode before, keep their longer words.
 */
export function skipNoteLine(note: SkipNote): string {
  if (note.kind !== "ad" || note.ended) return skipNoteText(note)
  const seconds = Math.round(note.length)
  return seconds < 60
    ? `Skipped a ${seconds}s ad`
    : `Skipped a ${formatClock(note.length)} ad`
}
