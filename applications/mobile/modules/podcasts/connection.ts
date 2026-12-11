// LOFI-FORK: the podcasts section's Home (see FORK.md).
//
// Whether the phone has a connection, as far as JavaScript can tell: the native module does not
// say, so a refresh of the feeds does (see dbFeeds.ts). Until a refresh says otherwise the phone
// counts as connected.

export type ConnectionNews = "online" | "offline" | null

/**
 * What a finished refresh says about the connection: offline when it gave up on a connection
 * that carries no data (see connectionWatch.ts) or when every one of at least three shows failed;
 * back when any show was read; nothing when it can't tell (few shows, all failed: a bad feed
 * is the likelier cause).
 */
export function connectionAfterRefresh(run: {
  shows: number
  failed: number
  gaveUp: boolean
}): ConnectionNews {
  if (run.shows === 0) return null
  if (run.gaveUp) return "offline"
  if (run.failed < run.shows) return "online"
  return run.shows >= 3 ? "offline" : null
}
