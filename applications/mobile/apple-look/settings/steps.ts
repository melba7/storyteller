// LOFI-FORK: the numbers of the settings pages (see FORK.md).

export type Steps = { min: number; max: number; step: number }

/**
 * The number after one step up or down, never past its ends. It is rounded to hundredths: 0.7 and
 * fourteen times 0.05 are not quite 1.4 for a computer, and a saved 1.4000000000000004 would no
 * longer count as the app's own size.
 */
export function steppedValue(
  value: number,
  direction: 1 | -1,
  { min, max, step }: Steps,
): number {
  const next = Math.round((value + direction * step) * 100) / 100
  return Math.min(max, Math.max(min, next))
}
