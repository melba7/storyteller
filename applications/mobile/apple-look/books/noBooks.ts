// LOFI-FORK: what Books says while there is not a single book (see FORK.md).
//
// A pure rule, so that it can be tested without the app.

/**
 * Without a server the way to books is to connect one. With one it is not the server that is
 * missing: it has no books yet, or nobody has reached it so far. A pull asks it once more, and says
 * so when nobody answers.
 */
export function noBooksLine(connected: boolean, importing: string): string {
  return connected
    ? `Your server has sent none so far. Pull down to try again, or import a book in ${importing}.`
    : `Connect your Storyteller server, or import a book in ${importing}.`
}
