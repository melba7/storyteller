// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { minuteNow } from "@/modules/podcasts/sameProps"
import {
  EPISODES_CHART,
  type EpisodesState,
} from "@/modules/podcasts/topEpisodes"

import { ChartList } from "./ChartList"
import { ResultShape, useResultHeight } from "./ResultRow"
import { TrendingEpisodeRow } from "./TrendingEpisodeRow"
import { useChartLists } from "./useChartLists"

const IDS = [EPISODES_CHART]

/**
 * "Trending Episodes" in full: Apple's episode chart as a list of episode rows, pushed from the
 * heading on New. It starts from the list the shelf already holds.
 */
export function TrendingEpisodes() {
  const { states, retry } = useChartLists(IDS, true)
  const state = states[EPISODES_CHART] as EpisodesState | undefined
  // One clock for the whole list, so "20h ago" does not differ between rows.
  const now = minuteNow()
  return (
    <ChartList
      title="Trending Episodes"
      items={state?.status === "ready" ? state.episodes : undefined}
      keyOf={(episode) => episode.episodeId}
      height={useResultHeight()}
      shape={<ResultShape end={false} />}
      problem={
        state?.status === "missing"
          ? "Couldn't reach Apple's charts. Check your connection."
          : null
      }
      onRetry={retry}
      renderRow={({ item, last }) => (
        <TrendingEpisodeRow episode={item} now={now} last={last} />
      )}
    />
  )
}
