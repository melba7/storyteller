// LOFI-FORK: the speeds of both players (see FORK.md).

export interface SpeedRange {
  min: number
  max: number
  /** The least change, such as 0.05. */
  step: number
}

/** The nearest speed that can be chosen, without the crumbs of adding tenths. */
export function speedOn(value: number, { min, max, step }: SpeedRange) {
  const steps = Math.round(value / step)
  const near = Number((steps * step).toFixed(2))
  return Math.min(max, Math.max(min, near))
}

/** One step slower (-1) or faster (1). A value between two steps goes to the next one. */
export function speedAfter(
  value: number,
  direction: 1 | -1,
  range: SpeedRange,
) {
  const at = value / range.step
  // A crumb below or above a whole step is that step.
  const whole = Math.round(at)
  const on = Math.abs(at - whole) < 0.001
  const next = on
    ? whole + direction
    : direction > 0
      ? Math.ceil(at)
      : Math.floor(at)
  return speedOn(next * range.step, range)
}

/** The slider's width on the closed phone, and how wide a step must be there for a finger. */
const SLIDER = 350
const FINGER = 10

/** Whether a finger can move the slider by one step: 14 points in Podcasts, 5 for a book. */
export function fingerCanStep({ min, max, step }: SpeedRange) {
  return (SLIDER / (max - min)) * step >= FINGER
}

/** "1×", "1.25×", "1.5×". */
export function speedWord(value: number) {
  return `${Number(value.toFixed(2))}×`
}
