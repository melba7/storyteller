// LOFI-FORK: the podcasts section's charts, read ahead (see FORK.md).
//
// While the app starts, the saved charts are read from the library's cache (never fetched), so
// New draws its shelves from the first frame instead of as skeletons.
import type { FollowedShow } from "./categories"
import { keptChart } from "./chartBatch"
import { planChartLists } from "./chartLists"
import type { ChartDeps } from "./charts"
import { warmTopEpisodes } from "./topEpisodes"

/**
 * The chart ids New asks for: "Top Shows" and the categories that have a shelf there ("For You"
 * picks from the same ones). The episode list has its own loader and is not here; `warmCharts`
 * reads it on its own.
 */
export function chartsToWarm(followed: FollowedShow[]): string[] {
  return planChartLists(followed)
    .filter((list) => list.kind === "shows")
    .map((list) => list.id)
}

/** Reads each saved chart and the episode chart; one that can't be read is left for its page. Never rejects. */
export async function warmCharts(
  followed: FollowedShow[],
  deps: Pick<ChartDeps, "cacheGet" | "cachePut">,
): Promise<void> {
  await Promise.all([
    warmTopEpisodes(deps),
    ...chartsToWarm(followed).map((id) =>
      keptChart(id, deps).catch(() => null),
    ),
  ])
}
