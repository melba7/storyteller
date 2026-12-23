// LOFI-FORK: the podcasts section's search (see FORK.md).

/**
 * Whether the words typed have not been searched yet. A search's own "searching" flag turns
 * true only after the first draw with the new words, so without this that draw shows
 * "nothing found".
 */
export function searchPending(term: string, ran: string): boolean {
  const trimmed = term.trim()
  return trimmed !== "" && trimmed !== ran
}
