// LOFI-FORK: the podcasts section's Library rooms (see FORK.md).
//
// Pure rules for Library's "Recently Updated" grid.
import { agoLabel } from "./homeLook"

/** One followed show in the grid: when its newest episode came out and whether it has new ones. */
export type RecentShow = {
  showId: string
  newestAt: number
  unplayed: number
}

/**
 * The grey line under a show in "Recently Updated": "Updated 2h ago", "Updated 3d ago", and after
 * 30 days the date. A date in the future counts as now.
 */
export function updatedLabel(newestAt: number, now: number): string {
  return `Updated ${agoLabel(newestAt, now)}`
}

/** Reads the rows of `RECENT_SHOWS_SQL`. A row without a usable date is left out. */
export function recentShowsFromRows(
  rows: readonly Record<string, unknown>[],
): RecentShow[] {
  return rows.flatMap((row) => {
    const newest = row["newest_at"]
    const id = row["show_id"]
    if (typeof id !== "string" || typeof newest !== "number") return []
    return [
      { showId: id, newestAt: newest, unplayed: Number(row["unplayed"] ?? 0) },
    ]
  })
}
