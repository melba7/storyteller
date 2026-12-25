// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { View } from "react-native"

import { type ChartListPlan } from "@/modules/podcasts/chartLists"
import { categoryHref, pushOnce } from "@/modules/podcasts/routes"

import { Arrive } from "./Arrive"
import { useChartHref } from "./ChartRow"
import {
  EpisodeChartShelf,
  EpisodeShelfRoom,
  EpisodeShelfSkeleton,
} from "./EpisodeChartShelf"
import { SectionHeader } from "./SectionHeader"
import { ShowShelf, ShowShelfRoom, ShowShelfSkeleton } from "./ShowShelf"
import { type ChartListStates } from "./useChartLists"
import { useShelfSteps } from "./useShelfSteps"

/**
 * New's chart lists, one after the other: its heading (the chevron opens the ranked page), then a
 * loading shape of the shelf's exact height, or the ranked first shows. "Trending Episodes" has a
 * shelf of episode rows. A missing list draws nothing, heading included: the page says once, at
 * "Top Shows", that the charts are out of reach. The first shelves are drawn at once; the others
 * follow in steps, and until then hold their height under their heading.
 */
export function ChartShelves({
  lists,
  states,
}: {
  lists: ChartListPlan[]
  states: ChartListStates
}) {
  const router = useRouter()
  const segments = useSegments()
  const hrefFor = useChartHref()
  const drawn = useShelfSteps(lists.length)

  function shelf(list: ChartListPlan, position: number) {
    const state = states[list.id]
    const waits = position >= drawn
    if (list.kind === "episodes") {
      if (waits) return <EpisodeShelfRoom />
      if (state?.status !== "ready" || !("episodes" in state)) {
        return <EpisodeShelfSkeleton />
      }
      return (
        <Arrive>
          <EpisodeChartShelf episodes={state.episodes.slice(0, list.shelf)} />
        </Arrive>
      )
    }
    if (waits) return <ShowShelfRoom ranked />
    if (state?.status !== "ready" || !("shows" in state)) {
      return <ShowShelfSkeleton ranked />
    }
    return (
      <Arrive>
        <ShowShelf
          shows={state.shows.slice(0, list.shelf).map((show, index) => ({
            key: show.appleId,
            imageUrl: show.imageUrl,
            title: show.title,
            caption: show.author,
            rank: index + 1,
            ...hrefFor(show),
          }))}
        />
      </Arrive>
    )
  }

  return lists.map((list, position) =>
    states[list.id]?.status === "missing" ? null : (
      <View key={list.id}>
        <SectionHeader
          title={list.title}
          onPress={() => pushOnce(router, categoryHref(list.id, segments))}
        />
        {shelf(list, position)}
      </View>
    ),
  )
}
