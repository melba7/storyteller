// LOFI-FORK: the podcasts section's player rules (see FORK.md).
//
// The listener's own time. Whatever the app says is "left" of an episode is how long it still
// takes at the speed it plays at; an episode that was not started keeps its published length.

/** How long `seconds` of an episode take at a speed. */
export function ownTime(seconds: number, speed: number): number {
  return Number.isFinite(speed) && speed > 0 ? seconds / speed : seconds
}

/** The speed an episode plays at: its show's own, or else the listener's. */
export function speedFor(
  showSpeed: number | null | undefined,
  listenerSpeed: number,
): number {
  return showSpeed ?? listenerSpeed
}
