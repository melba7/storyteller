// LOFI-FORK: the list that an episode's page was opened from (see docs/POLISH-DESIGN.md, FORK.md).
//
// On the open iPhone Duo an episode's page has that list in its right half, so the page's address
// names it: `episodeHref(segments, id, "latest")`. Without one, the episode's show stands there.

export type ListSource =
  | "latest"
  | "saved"
  | "downloads"
  | "history"
  | "bookmarks"
  | "up-next"
  | `playlist:${string}`
  | `show:${string}`

const PLAIN = [
  "latest",
  "saved",
  "downloads",
  "history",
  "bookmarks",
  "up-next",
] as const

/** The source that an address names, or null when it names none that we know. */
export function listSource(value: string | undefined): ListSource | null {
  if (value === undefined) return null
  if ((PLAIN as readonly string[]).includes(value)) return value as ListSource
  return /^(playlist|show):.+$/.test(value) ? (value as ListSource) : null
}
