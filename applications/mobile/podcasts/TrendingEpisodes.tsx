// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CloudOff, ListX } from "lucide-react-native"
import { FlatList } from "react-native"

import {
  EPISODES_CHART,
  type ChartEpisode,
  type EpisodesState,
} from "@/modules/podcasts/topEpisodes"

import { EmptyState } from "./EmptyState"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { TrendingEpisodeRow } from "./TrendingEpisodeRow"
import { useChartLists } from "./useChartLists"

const IDS = [EPISODES_CHART]

/**
 * "Trending Episodes" in full: Apple's episode chart as one list of episode rows, pushed from
 * the heading's chevron on Home and New. It starts from the list the shelf already holds.
 */
export function TrendingEpisodes() {
  const { states, retry } = useChartLists(IDS, true)
  const state = (states[EPISODES_CHART] as EpisodesState | undefined) ?? {
    status: "loading",
  }
  const now = Date.now()
  return (
    <>
      {state.status === "loading" ? (
        <BelowBar>
          <RowsSkeleton />
        </BelowBar>
      ) : state.status === "missing" ? (
        <BelowBar>
          <EmptyState
            icon={CloudOff}
            tone="error"
            title="No chart right now"
            body="Couldn't reach Apple's charts. Check your connection."
            action={{ label: "Try Again", onPress: retry }}
          />
        </BelowBar>
      ) : (
        <FlatList<ChartEpisode>
          className="bg-background flex-1"
          data={state.episodes}
          keyExtractor={(episode) => episode.episodeId}
          contentContainerClassName="px-safe-or-4 plus:px-safe-or-5"
          contentInsetAdjustmentBehavior="automatic"
          ListEmptyComponent={
            <EmptyState
              icon={ListX}
              title="Nothing here yet"
              body="Nothing is on this chart right now."
            />
          }
          renderItem={({ item, index }) => (
            <TrendingEpisodeRow
              episode={item}
              now={now}
              last={index === state.episodes.length - 1}
            />
          )}
        />
      )}
      <ScreenBar title="Trending Episodes" />
    </>
  )
}
