// LOFI-FORK: the podcasts section's refresh (see FORK.md).

/** The most shows named in the line; more than this are only counted. */
const MOST_NAMED = 3

/**
 * The line shown when a pull to refresh could not read some feeds: their names when there are
 * a few, and a count with a hint when there are many (the phone is most likely offline).
 */
export function refreshProblem(failed: readonly string[]): string {
  if (failed.length > MOST_NAMED) {
    return `Couldn't refresh ${failed.length} shows. Check your connection.`
  }
  return `Couldn't refresh ${failed.join(", ")}.`
}
