// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { SearchX } from "lucide-react-native"

import {
  CHART_CATEGORIES,
  type ChartShow,
  TOP_CHART,
} from "@/modules/podcasts/charts"
import { EPISODES_CHART } from "@/modules/podcasts/topEpisodes"

import { ChartList } from "./ChartList"
import { EmptyState } from "./EmptyState"
import { ResultShape, useResultHeight } from "./ResultRow"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { ShowResult, useFollowed } from "./ShowResult"
import { TrendingEpisodes } from "./TrendingEpisodes"
import { useChart } from "./discoverHooks"

const NONE: ChartShow[] = []

/**
 * A category's top podcasts, or the overall chart ("Top Shows"), as a list pushed from New or
 * Search. "Trending Episodes" has its own page of episode rows.
 */
export function CategoryChart({ id }: { id: string }) {
  if (id === EPISODES_CHART) return <TrendingEpisodes />
  const name =
    id === TOP_CHART
      ? "Top Shows"
      : CHART_CATEGORIES.find((category) => category.id === id)?.name
  return name ? (
    <ShowChart id={id} name={name} />
  ) : (
    <>
      <BelowBar title="Category">
        <EmptyState
          icon={SearchX}
          title="Category Not Found"
          body="Apple Podcasts has no category like this."
        />
      </BelowBar>
      <ScreenBar large title="Category" />
    </>
  )
}

/** The chart's shows with their ranks. The round plus at a row's end follows a show at once. */
function ShowChart({ id, name }: { id: string; name: string }) {
  const chart = useChart(id)
  const shows = useFollowed(chart.data ?? NONE)
  return (
    <ChartList
      title={name}
      items={chart.data && shows}
      keyOf={(show) => show.appleId}
      height={useResultHeight()}
      shape={<ResultShape ranked />}
      problem={chart.data ? null : chart.error}
      onRetry={chart.retry}
      renderRow={({ item, index, width, last }) => (
        <ShowResult show={item} rank={index + 1} width={width} last={last} />
      )}
    />
  )
}
