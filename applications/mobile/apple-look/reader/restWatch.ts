// LOFI-FORK: when a hand rests on the empty part under the page (see docs/POLISH-DESIGN.md, FORK.md).
// Pure, so it is tested without a phone.

/** A finger that stays this long rests. A tap is over sooner. */
export const RESTS_MS = 300

/**
 * Tells once for each finger that stays, in whatever way it moves meanwhile. Two thumbs that hold the
 * phone count each for itself, so one that lets go does not end the other's rest.
 */
export function restWatch() {
  const waits = new Map<string, ReturnType<typeof setTimeout>>()
  return {
    down(fingers: string[], onRest: () => void) {
      for (const finger of fingers)
        waits.set(finger, setTimeout(onRest, RESTS_MS))
    },
    up(fingers: string[]) {
      for (const finger of fingers) {
        clearTimeout(waits.get(finger))
        waits.delete(finger)
      }
    },
    stop() {
      for (const wait of waits.values()) clearTimeout(wait)
      waits.clear()
    },
  }
}
