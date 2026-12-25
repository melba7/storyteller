// LOFI-FORK: the podcasts section's multi-select (see FORK.md).
//
// Pure rules for picking several episodes in a list and what each bulk action applies to.
// The actions themselves (database, downloads, Up Next) are in the screens' bulk.ts.

export type BulkAction =
  | "download"
  | "played"
  | "unplayed"
  | "archive"
  | "unarchive"
  | "star"
  | "unstar"
  | "queueNext"
  | "queueLast"

/** The selected ids after tapping one: added, or removed when it was selected. */
export function toggleSelected(
  selected: readonly string[],
  id: string,
): string[] {
  return selected.includes(id)
    ? selected.filter((other) => other !== id)
    : [...selected, id]
}

/** Every id selected, or none when every id already was. */
export function selectAll(
  selected: readonly string[],
  all: readonly string[],
): string[] {
  return all.every((id) => selected.includes(id)) && all.length > 0
    ? []
    : [...all]
}

/** The title of the selection bar. */
export function selectionLabel(count: number): string {
  return count === 0 ? "Select episodes" : `${count} selected`
}

/**
 * The episodes of the list whose ids are picked, in the list's order. The ids are put in a
 * set once, so a long list with many picked does not search the picked ids for every episode.
 */
export function pickedEpisodes<T extends { id: string }>(
  episodes: readonly T[],
  selectedIds: readonly string[],
): T[] {
  const wanted = new Set(selectedIds)
  return episodes.filter((episode) => wanted.has(episode.id))
}

type Pickable = {
  id: string
  played: boolean
  archived: boolean
  starred: boolean
}

/**
 * The ids a bulk action applies to, in the order given: marking played skips what is
 * played, archiving skips what is archived, and so on. Downloading skips archived and
 * played episodes and the ones already on the phone or on their way (`downloaded`).
 */
export function bulkTargets(
  action: BulkAction,
  episodes: readonly Pickable[],
  downloaded: ReadonlySet<string>,
): string[] {
  const wanted = (episode: Pickable): boolean => {
    switch (action) {
      case "played":
        return !episode.played
      case "unplayed":
        return episode.played
      case "archive":
        return !episode.archived
      case "unarchive":
        return episode.archived
      case "star":
        return !episode.starred
      case "unstar":
        return episode.starred
      case "download":
        return (
          !episode.archived && !episode.played && !downloaded.has(episode.id)
        )
      case "queueNext":
      case "queueLast":
        return true
    }
  }
  return episodes.filter(wanted).map((episode) => episode.id)
}

/**
 * The order to hand episodes to Up Next so they end up in the order shown: to the bottom
 * one by one, to the top from the last up (each goes first).
 */
export function upNextOrder(
  ids: readonly string[],
  place: "next" | "last",
): { id: string; place: "next" | "last" }[] {
  const ordered = place === "next" ? [...ids].reverse() : [...ids]
  return ordered.map((id) => ({ id, place }))
}

/** What the short line says after a bulk action on `count` episodes. */
export function bulkDone(action: BulkAction, count: number): string {
  if (count === 0) {
    return action === "download" ? "Nothing to download" : "Nothing to change"
  }
  const episodes = count === 1 ? "1 episode" : `${count} episodes`
  switch (action) {
    case "played":
      return `${episodes} marked as played`
    case "unplayed":
      return `${episodes} marked as unplayed`
    case "archive":
      return `${episodes} archived`
    case "unarchive":
      return `${episodes} unarchived`
    case "star":
      return `${episodes} saved`
    case "unstar":
      return `${episodes} removed from Saved`
    case "download":
      return `Downloading ${episodes}`
    case "queueNext":
      return `Playing ${episodes} next`
    case "queueLast":
      return `Added ${episodes} to Up Next`
  }
}
