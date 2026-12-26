// LOFI-FORK: the podcasts section's full-screen player (see FORK.md).
//
// The words of the player sheet: the episode's date, the time left and the mini player's line.
// Pure, so they are tested without a screen.

export interface SheetColors {
  top: string
  bottom: string
  /** The colour about two thirds down, where a title's fade ends. */
  mid: string
  /** The main text and controls: white or black. */
  ink: "#ffffff" | "#000000"
  /** The date and show name, and the times: the ink softened into the sheet's colour. */
  tint: string
  muted: string
  /** The scrubber: the played part, and the rest of the bar. */
  fill: string
  rest: string
  /** Quiet words and symbols on `rest`, a lit row or a field, where `muted` can't be read. */
  quiet: string
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

/**
 * The episode's date as the player says it: "November 12", with the year when it is not this
 * year. Empty when the feed gave no date.
 */
export function dateWords(
  publishedAt: number | null,
  now: number = Date.now(),
): string {
  if (publishedAt === null || !Number.isFinite(publishedAt)) return ""
  const date = new Date(publishedAt)
  const day = `${MONTHS[date.getMonth()]} ${date.getDate()}`
  return date.getFullYear() === new Date(now).getFullYear()
    ? day
    : `${day}, ${date.getFullYear()}`
}

/** "12m left", "1h 5m left"; empty when nothing is left or the length is not known. */
export function leftWords(position: number, duration: number | null): string {
  if (duration === null || !Number.isFinite(duration) || duration <= 0)
    return ""
  const minutes = Math.ceil(Math.max(0, duration - position) / 60)
  if (minutes <= 0) return ""
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${minutes}m left`
  return rest === 0 ? `${hours}h left` : `${hours}h ${rest}m left`
}

/** The mini player's second line: the episode's date, as in Apple Podcasts, else nothing. */
export function miniSubtitle(
  publishedAt: number | null,
  now: number = Date.now(),
): string {
  return dateWords(publishedAt, now)
}

/** About what a letter of a note takes in the small player, at its largest text size. */
const NOTE_LETTER = 8

/**
 * Whether the words of a skipped ad get the artwork's and the title's place in the small player.
 * Beside Undo a closed iPhone Duo has 36 pt left for them, which said "Ski…". `width` is the
 * row's own, 0 until it is measured.
 */
export function noteTakesRow(
  words: string,
  width: number,
  compact: boolean,
): boolean {
  // The rest of the row: its sides and gaps, the artwork, Undo, play and skip forward, which the
  // compact row leaves out.
  const rest = compact ? 188 : 254
  return width > 0 && width - rest < words.length * NOTE_LETTER
}
