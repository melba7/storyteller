// LOFI-FORK: how much is going on in the atmosphere, in steps to choose from (see FORK.md).
import { intensityLabel } from "@/modules/lofi-score/status"

const STEPS = [0, 0.25, 0.5, 0.75, 1] as const

export type SoundStep = {
  value: number
  label: string
  chosen: boolean
  /** The one it is until somebody chooses another. */
  usual: boolean
}

const nearestTo = (intensity: number) =>
  STEPS.reduce((best, step) =>
    Math.abs(step - intensity) < Math.abs(best - intensity) ? step : best,
  )

/** The steps in words, with the one nearest to what is set and the one nearest to the usual. */
export function soundSteps(intensity: number, usual: number): SoundStep[] {
  return STEPS.map((value) => ({
    value,
    label: intensityLabel(value),
    chosen: value === nearestTo(intensity),
    usual: value === nearestTo(usual),
  }))
}
