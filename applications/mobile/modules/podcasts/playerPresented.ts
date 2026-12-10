// LOFI-FORK: the podcasts section's player (see FORK.md).
//
// Something that must wait until the player's sheet has finished sliding up, such as the
// transcript page that the episode menu's "View Transcript" asks for: a modal pushed while the
// sheet is still animating can be dropped by the native stack. The stack's `transitionEnd`
// event (not `transitionStart`) says the sheet is up; the layout's listener calls
// `playerPresented`, and the player screen waits with `whenPlayerPresented`.
//
// There is one player and so one waiter. An end that nobody waits for is forgotten: it must not
// run the task of the next player, whose sheet is not up yet.

/** If the stack never reports the sheet's end, the task runs this long after it was asked. */
export const PRESENTED_FALLBACK_MS = 1500

let waiting: { go: () => void; cancel: () => void } | null = null

/**
 * Runs `run` once the sheet is up (or after the fallback time). Returns the cancel function,
 * for when the player goes away first. A newer wait replaces an older one.
 */
export function whenPlayerPresented(run: () => void): () => void {
  waiting?.cancel()
  let live = true
  const timer = setTimeout(go, PRESENTED_FALLBACK_MS)
  const mine = { go, cancel }
  function cancel() {
    live = false
    clearTimeout(timer)
    if (waiting === mine) waiting = null
  }
  function go() {
    if (!live) return
    cancel()
    try {
      run()
    } catch (cause) {
      console.warn("Couldn't run what waited for the player", cause)
    }
  }
  waiting = mine
  return cancel
}

/** The player's sheet finished sliding up. */
export function playerPresented() {
  waiting?.go()
}
