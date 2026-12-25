// LOFI-FORK: the podcasts section's show notes, for the episode's page (see FORK.md).
//
// Many notes hold a list of what comes when: "12:34 The storm". A tap on such a time plays from
// there. "Live on Friday at 7:30" is no such time, so one counts only at the start of a line, in
// brackets, or at the end of a line after a dash or a colon, and only within the episode.
import { type NotesPart, splitNotes } from "./episodeLook"

export type NotesPiece =
  | NotesPart
  | { type: "time"; text: string; seconds: number }

const TIME = /(?:\d{1,2}:)?\d{1,2}:\d{2}/g
/** What may stand before the first time of a line: bullets, dashes, brackets. */
const LINE_START = /^[\s•·*\-–—>#([]*$/
const OPENS = /[([]\s*$/
const SET_APART = /[-–—:|…]\s*$/
const LINE_END = /^\s*[)\].]?\s*$/
const CLOCK = /^\s?(?:[ap]\.?m\b|uhr\b|o'clock\b|h\b)/i

function secondsOf(text: string): number | null {
  const parts = text.split(":").map(Number)
  // "1:75" is no time, and neither is "70:10:00".
  if (parts.slice(1).some((part) => part > 59)) return null
  return parts.reduce((total, part) => total * 60 + part, 0)
}

/** Whether the time at `from` to `to` in `text` says where in the episode something is. */
function isPlace(text: string, from: number, to: number): boolean {
  if (/[\d:.,]$/.test(text.slice(0, from))) return false
  const after = text.slice(to)
  if (/^[\d:]/.test(after) || CLOCK.test(after)) return false
  const before = text.slice(text.lastIndexOf("\n", from - 1) + 1, from)
  if (LINE_START.test(before) || OPENS.test(before)) return true
  const line = after.split("\n", 1)[0] ?? ""
  return SET_APART.test(before) && LINE_END.test(line)
}

/** Text without links, with its times cut out. `lineStart` is false right after a link. */
function withTimes(
  text: string,
  lineStart: boolean,
  duration: number | null,
): NotesPiece[] {
  // A letter that no rule takes for the start of a line stands for the link before it.
  const whole = lineStart ? text : `a${text}`
  const offset = whole.length - text.length
  const pieces: NotesPiece[] = []
  let last = offset
  for (const match of whole.matchAll(TIME)) {
    const [time] = match
    const seconds = secondsOf(time)
    if (seconds === null || (duration !== null && seconds >= duration)) continue
    if (!isPlace(whole, match.index, match.index + time.length)) continue
    if (match.index > last)
      pieces.push({ type: "text", text: whole.slice(last, match.index) })
    pieces.push({ type: "time", text: time, seconds })
    last = match.index + time.length
  }
  if (last < whole.length)
    pieces.push({ type: "text", text: whole.slice(last) })
  return pieces
}

/**
 * The notes as paragraphs, each cut into text, links and times to play from. `duration` is the
 * episode's length in seconds, when the feed says it.
 */
export function notesParagraphs(
  notes: string,
  duration: number | null,
): NotesPiece[][] {
  return notes
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== "")
    .map((paragraph) =>
      splitNotes(paragraph).flatMap((part, index) =>
        part.type === "link"
          ? [part]
          : withTimes(part.text, index === 0, duration),
      ),
    )
}
