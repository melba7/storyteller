// LOFI-FORK: the podcasts section's refresh (see FORK.md).
//
// Tells a refresh that the connection carries no data (the subway: bars, but nothing arrives),
// so it stops starting feed reads that would each wait out their 30 seconds.

/** A read that went on this long (the phone's own limit is 30 s per request) was held up by the connection. */
export const HUNG_MS = 15_000

/**
 * Watches the feed reads of one refresh. A read counts as hung when it failed after `hungMs`
 * (a 404 or a feed that does not parse fails at once and never counts), and so does one that
 * is still going after `hungMs`. When `batch` reads are hung, the connection is the
 * problem, whichever feeds they are: `shouldGiveUp` says so. A read that worked starts the
 * count again. `key` names a read, and `now` is the clock in milliseconds.
 */
export function connectionWatch(batch: number, hungMs: number = HUNG_MS) {
  const running = new Map<number, number>()
  let hungInARow = 0
  return {
    start(key: number, now: number): void {
      running.set(key, now)
    },
    end(key: number, now: number, failed: boolean): void {
      const began = running.get(key)
      running.delete(key)
      hungInARow =
        failed && began !== undefined && now - began >= hungMs
          ? hungInARow + 1
          : 0
    },
    shouldGiveUp(now: number): boolean {
      let hung = hungInARow
      for (const began of running.values()) {
        if (now - began >= hungMs) hung += 1
      }
      return hung >= batch
    },
  }
}
