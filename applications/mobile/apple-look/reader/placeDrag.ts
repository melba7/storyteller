// LOFI-FORK: where a drag on the reader's bar leads (see docs/POLISH-DESIGN.md, FORK.md). Pure, so it
// is tested without a phone.

const within = (place: number, stop: number) =>
  Math.min(stop, Math.max(0, place))

/**
 * The place in the chapter after the finger went `moved` points sideways. It goes on from the place
 * one is at, wherever on the bar the finger came down, and the width of the track is the chapter.
 */
export function draggedTo({
  from,
  moved,
  width,
  stop,
}: {
  from: number
  moved: number
  width: number
  stop: number
}): number {
  if (!(width > 0) || !(stop > 0)) return from
  return within(from + (moved / width) * stop, stop)
}

/** One swipe up or down with VoiceOver: a step, or in a long chapter a twentieth of it. */
export function steppedTo({
  from,
  stop,
  on,
}: {
  from: number
  stop: number
  on: boolean
}): number {
  const step = Math.max(1, Math.round(stop / 20))
  return within(Math.round(from) + (on ? step : -step), stop)
}
