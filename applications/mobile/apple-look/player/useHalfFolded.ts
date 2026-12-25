// LOFI-FORK: whether an iPhone Duo is half folded (see docs/POLISH-DESIGN.md, FORK.md).
import { type Hinge, addHingeListener, getHinge } from "expo-hinge"
import { useSyncExternalStore } from "react"

/** Between these degrees the fold is a real corner in the page. Flatter it is only a line. */
const BENT = { from: 30, to: 165 } as const

export const isBent = (hinge: Hinge | null) =>
  hinge !== null && hinge.angle > BENT.from && hinge.angle < BENT.to

const subscribe = (tell: () => void) => {
  const subscription = addHingeListener(tell)
  return () => subscription.remove()
}

/** Draws again when the answer changes, and not for every degree. */
export function useHalfFolded(): boolean {
  return useSyncExternalStore(subscribe, () => isBent(getHinge()))
}
