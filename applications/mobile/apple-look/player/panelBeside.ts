// LOFI-FORK: which panel stands beside a player (see docs/POLISH-DESIGN.md, FORK.md).
//
// The open iPhone Duo shows more, not the same thing bigger: beside a player's controls stands a
// panel from the start, the one that stood there the last time. Pure, so the rule is tested
// without a phone. `usePanelBeside.ts` asks it.

export interface PanelFacts<P extends string> {
  /** The window has room for a panel beside the controls. */
  beside: boolean
  /**
   * What a finger, a menu or a link opened since the player opened, or "art" for the picture after
   * a finger closed a panel here. Null when nobody chose.
   */
  chosen: P | "art" | null
  /** What stood beside this half's player the last time, or null when nothing ever did. */
  last: P | "art" | null
  /** What stands there the first time, or null for the picture. */
  first: P | null
  /** Whether a panel has something to show for what plays now. */
  has: (panel: P) => boolean
}

/**
 * What takes the picture's place. A chosen panel stays however the phone is folded. One that nobody
 * chose is there only where there is room, so the closed phone opens with the picture.
 */
export function panelBeside<P extends string>({
  beside,
  chosen,
  last,
  first,
  has,
}: PanelFacts<P>): P | "art" {
  if (chosen !== null) return chosen
  if (!beside) return "art"
  if (last === "art" || (last !== null && has(last))) return last
  return first ?? "art"
}

/**
 * What a tap leaves chosen. Back to the picture on a closed phone only ends what was open there:
 * it is no wish for the picture where there is room for both.
 */
export const chosenBy = <P extends string>(
  panel: P | "art",
  beside: boolean,
): P | "art" | null => (panel === "art" && !beside ? null : panel)
