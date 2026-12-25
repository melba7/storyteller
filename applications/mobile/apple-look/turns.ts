// LOFI-FORK: what one does not see changes after what one sees (see FORK.md).
//
// The switch "Books | Podcasts" gives all four tabs another first page. iOS puts up the page one
// sees only when all of them are done, so the hidden ones take turns after it.

/** The page one sees has come by then, and no finger has gone from the switch to a tab yet. */
export const FIRST_TURN_MS = 350
/** The pause until the next one, so each has a moment of its own. */
export const NEXT_TURN_MS = 80

const waiting: (() => void)[] = []
let bell: ReturnType<typeof setTimeout> | null = null

function ring(): void {
  waiting.shift()?.()
  bell = waiting.length > 0 ? setTimeout(ring, NEXT_TURN_MS) : null
}

/** Calls `go` in its turn. The answer takes it out of the row again. */
export function inTurn(go: () => void): () => void {
  waiting.push(go)
  bell ??= setTimeout(ring, FIRST_TURN_MS)
  return () => {
    const place = waiting.indexOf(go)
    if (place !== -1) waiting.splice(place, 1)
  }
}
