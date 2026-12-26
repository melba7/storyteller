// LOFI-FORK: what the tab bar's one mini player shows, and in which shape (see
// docs/POLISH-DESIGN.md, FORK.md).

export type MiniKind = "book" | "episode"

/** A book that can be heard. One without audio never comes to the mini player. */
export interface MiniBook {
  uuid: string
  format: "readaloud" | "audiobook"
}

export type MiniNow =
  | { kind: "episode" }
  /** `open` is false while the app only remembers the book: it is opened by the first play. */
  | (MiniBook & { kind: "book"; open: boolean })
  | null

/**
 * What was played last, as long as it is there, or else the other one. Before anything was played a
 * book that was opened stands before an episode that is only remembered.
 */
export function miniNow({
  last,
  book,
  remembered,
  hasEpisode,
}: {
  last: MiniKind | null
  /** The book that is open now. */
  book: MiniBook | null
  /** The book that played last. It may have been closed since, by a restart or by another book. */
  remembered: MiniBook | null
  hasEpisode: boolean
}): MiniNow {
  const shown = book
    ? ({ ...book, kind: "book", open: true } as const)
    : remembered
      ? ({ ...remembered, kind: "book", open: false } as const)
      : null
  const episodeFirst = last === "episode" || (last === null && !book)
  return hasEpisode && (episodeFirst || !shown) ? { kind: "episode" } : shown
}

/** Whether two answers draw the same mini player. */
export function sameMini(one: MiniNow, other: MiniNow): boolean {
  if (one === null || other === null) return one === other
  if (one.kind === "episode" || other.kind === "episode")
    return one.kind === other.kind
  return (
    one.uuid === other.uuid &&
    one.format === other.format &&
    one.open === other.open
  )
}

/**
 * short: cover, title and second line, play, forward. shrunk: the same without forward, between the
 * tab bar's two circles. long: with speed, back, sleep, "…" and two more, on an open iPhone Duo.
 */
export type MiniForm = "short" | "shrunk" | "long"

/** From this width on the long one has room for its title. */
const LONG_FROM = 560

export function miniForm(width: number, shrunk: boolean): MiniForm {
  if (width >= LONG_FROM) return "long"
  return shrunk ? "shrunk" : "short"
}

/**
 * How wide iOS will make it, for the first picture, before it is measured: the window without the
 * strip and the sides where the bars stand beside it (690 of 951), or the tab bar's width.
 */
export function firstWidth(windowWidth: number): number {
  return windowWidth >= LONG_FROM + 261 ? windowWidth - 261 : 290
}
