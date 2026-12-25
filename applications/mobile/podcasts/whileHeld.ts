// LOFI-FORK: what begins before the finger is gone (see FORK.md).

/** A tap rests longer than this. A finger that only starts to scroll has mostly gone on by then. */
export const RESTS_MS = 40

let waiting: ReturnType<typeof setTimeout> | null = null

function leave(): void {
  if (waiting) clearTimeout(waiting)
  waiting = null
}

/**
 * The handlers of a tile whose page gets ready while the finger is still on it. A tap lasts about a
 * tenth of a second, which is as long as such a read takes. `ready` must be harmless: many a touch
 * is no tap.
 */
export function whileHeld(ready: () => void) {
  return {
    onPressIn: () => {
      leave()
      waiting = setTimeout(() => {
        waiting = null
        ready()
      }, RESTS_MS)
    },
    onPressOut: leave,
  }
}
