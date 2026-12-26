// LOFI-FORK: the panel beside a player, and which one stood there the last time (see FORK.md).
import { useEffect, useState } from "react"

import { type PanelFacts, panelBeside } from "./panelBeside"

/** Each half of the app has its own, for as long as the app runs. */
type Half = "books" | "podcasts"
const stood: Partial<Record<Half, string>> = {}

/**
 * What takes the picture's place now (panelBeside.ts). What stands there by itself is settled when
 * the player opens, when the phone folds and when something else plays (`subject`), so that no
 * panel comes or goes under a finger because a queue got empty or a transcript was finished.
 */
export function usePanelBeside<P extends string>({
  half,
  subject,
  ...facts
}: Omit<PanelFacts<P>, "last"> & {
  half: Half
  subject: string
}): P | "art" {
  const { beside, chosen } = facts
  const settle = () => ({
    when: `${beside} ${subject}`,
    itself: panelBeside({
      ...facts,
      chosen: null,
      last: (stood[half] ?? null) as P | "art" | null,
    }),
  })
  const [settled, setSettled] = useState(settle)
  if (settled.when !== `${beside} ${subject}`) setSettled(settle())
  useEffect(() => {
    if (beside && chosen !== null) stood[half] = chosen
  }, [half, beside, chosen])
  return chosen ?? settled.itself
}
