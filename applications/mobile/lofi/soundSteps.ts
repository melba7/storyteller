// LOFI-FORK: how much is going on in the atmosphere, in steps to choose from (see FORK.md).
import { intensityLabel } from "@/modules/lofi-score/status"

const STEPS = [0, 0.25, 0.5, 0.75, 1] as const

export type SoundStep = { value: number; label: string; chosen: boolean }

/** The steps in words, with the one nearest to what is set. */
export function soundSteps(intensity: number): SoundStep[] {
  const away = (step: number) => Math.abs(step - intensity)
  const nearest = STEPS.reduce((best, step) =>
    away(step) < away(best) ? step : best,
  )
  return STEPS.map((value) => ({
    value,
    label: intensityLabel(value),
    chosen: value === nearest,
  }))
}
