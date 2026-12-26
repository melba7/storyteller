// LOFI-FORK: whether the open iPhone Duo is half folded (see docs/POLISH-DESIGN.md, FORK.md).
import { addHingeListener, getHinge } from "expo-hinge"
import { useSyncExternalStore } from "react"

import { halfFolded } from "./foldRules"
import { useWhenSeen } from "./useWhenSeen"

/**
 * How long the hinge has to rest before the phone counts as half folded. Every opening and closing
 * goes through these angles, and a page must not be laid out once more on the way.
 */
const RESTS_MS = 350

const listeners = new Set<() => void>()
let bent = false
let stop: (() => void) | undefined

function tell(next: boolean) {
  if (next === bent) return
  bent = next
  for (const listener of listeners) listener()
}

function watch() {
  let timer: ReturnType<typeof setTimeout> | undefined
  // A page can draw before iOS has told the app of its hinge, and then it comes with an event.
  bent = halfFolded(getHinge()?.angle ?? null, bent)
  const subscription = addHingeListener(({ hinge }) => {
    clearTimeout(timer)
    const next = halfFolded(hinge?.angle ?? null, bent)
    if (next === bent) return
    // Flat again at once: then the room is there. Bent only once the hand has stopped.
    if (!next) tell(false)
    else timer = setTimeout(() => tell(true), RESTS_MS)
  })
  return () => {
    clearTimeout(timer)
    subscription.remove()
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  stop ??= watch()
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    stop?.()
    stop = undefined
  }
}

/** The answer now, for what is not a component. */
export const isHalfFolded = () =>
  stop === undefined ? halfFolded(getHinge()?.angle ?? null, bent) : bent

/**
 * True while the open iPhone Duo rests half folded. Where the fold runs says the window:
 * `standingFold` and `lyingFold` in foldRules.ts. On a closed phone and on every other it is false.
 */
export function useHalfFolded(): boolean {
  return useWhenSeen(useSyncExternalStore(subscribe, isHalfFolded))
}
