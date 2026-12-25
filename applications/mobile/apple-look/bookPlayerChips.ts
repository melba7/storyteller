// LOFI-FORK: the colours of a chip in a player's row (see FORK.md).

/** The player's colours, as a chip needs them. */
export type ChipColors = {
  /** The player's text colour. */
  ink: string
  /** A chip's background while it is off. */
  rest: string
  /** The player's own colour: the words on a chip that is on. */
  sheet: string
}
