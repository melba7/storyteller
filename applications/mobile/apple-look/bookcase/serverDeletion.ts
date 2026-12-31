// LOFI-FORK: what a server says to "delete this book" (see docs/PLAN.md BS6, FORK.md).

/** What a request to a server failed with: the answer's number, or a word when there was none. */
export interface Failure {
  status?: number | string
}

/**
 * Whether the book may be gone all the same. A server deletes the book first, then its files, and
 * answers after that: for a long audiobook on a slow disk later than the phone waits.
 */
export function mayBeGone({ status }: Failure) {
  return typeof status !== "number" || status === 404 || status >= 500
}

export function deletingProblem({ status }: Failure) {
  if (status === 401) return "Sign in to your server again."
  if (status === 403)
    return "The server didn’t delete it. Your account may not be allowed to."
  if (typeof status === "number") return "The server couldn’t delete it."
  return "Your server didn’t answer, so the book is still there."
}
