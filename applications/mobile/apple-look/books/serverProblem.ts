// LOFI-FORK: what a pull says that did not reach the server (see FORK.md).
//
// A pure rule, so that it can be tested without the app.

/** What RTK Query keeps of a request that failed: `status` is the server's number, or a word. */
type Failure = object | undefined

/** Whether nobody answered, or the server could not do what it was asked. */
function isDown(failure: Failure): boolean {
  if (!failure) return false
  const status = "status" in failure ? failure.status : undefined
  return typeof status !== "number" || status >= 500
}

/**
 * One line for the page, or null while every server has answered. A login that a server no longer
 * takes has a card of its own (lofi/SignInAgainCard.tsx), and what else it answers is no matter of
 * the way to it.
 */
export function serverProblem(failures: readonly Failure[]): string | null {
  return failures.some(isDown)
    ? "Couldn’t reach your server. Check your connection."
    : null
}
