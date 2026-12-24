// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { PixelRatio, View } from "react-native"

import { Text } from "@/components/ui/text"
import { type ChartListPlan } from "@/modules/podcasts/chartLists"
import {
  EPISODE_SHELF_HEIGHT,
  shelfHeight,
  shelfTextScale,
  shelfTileSize,
} from "@/modules/podcasts/homeLook"
import { categoryHref, pushOnce } from "@/modules/podcasts/routes"

import { Arrive } from "./Arrive"
import { useChartHref } from "./ChartRow"
import { EpisodeChartShelf, EpisodeShelfSkeleton } from "./EpisodeChartShelf"
import { SectionHeader } from "./SectionHeader"
import { ShelfSkeleton } from "./ShelfSkeleton"
import { ShowShelf } from "./ShowShelf"
import { type ChartListStates } from "./useChartLists"
import { useShelfFrame } from "./usePageFrame"
import { useShelfSteps } from "./useShelfSteps"

/**
 * The chart lists of a page, one after the other: its heading (the chevron opens the ranked
 * page), then a skeleton of the shelf's exact height while it loads, or the ranked first
 * shows. "Trending Episodes" has its own shelf of episode rows; its chevron opens the whole
 * list. A missing list draws nothing, heading included. When every list is missing the page
 * shows one quiet line, unless `quiet` (a page that says so elsewhere). The first shelves are drawn at once; the others follow in steps, and
 * until then hold their exact height under their heading.
 */
export function ChartShelves({
  lists,
  states,
  quiet = false,
}: {
  lists: ChartListPlan[]
  states: ChartListStates
  quiet?: boolean
}) {
  const router = useRouter()
  const segments = useSegments()
  const hrefFor = useChartHref()
  const drawn = useShelfSteps(lists.length)
  const { width } = useShelfFrame()
  const rankedHeight = shelfHeight(
    shelfTileSize(width),
    true,
    shelfTextScale(PixelRatio.getFontScale()),
  )
  const stateOf = (id: string) => states[id]?.status ?? "loading"

  if (
    !quiet &&
    lists.length > 0 &&
    lists.every((list) => stateOf(list.id) === "missing")
  ) {
    return (
      <Text className="text-muted-foreground px-safe-or-4 plus:px-safe-or-5 pt-7 text-base">
        Couldn&apos;t load the charts. Pull down to try again.
      </Text>
    )
  }
  return (
    <>
      {lists.map((list, position) => {
        const state = states[list.id]
        if (state?.status === "missing") return null
        if (list.kind === "episodes") {
          return (
            <View key={list.id}>
              <SectionHeader
                title={list.title}
                onPress={() =>
                  pushOnce(router, categoryHref(list.id, segments))
                }
              />
              {position >= drawn ? (
                <View style={{ height: EPISODE_SHELF_HEIGHT }} />
              ) : state?.status === "ready" && "episodes" in state ? (
                <Arrive>
                  <EpisodeChartShelf
                    episodes={state.episodes.slice(0, list.shelf)}
                  />
                </Arrive>
              ) : (
                <EpisodeShelfSkeleton />
              )}
            </View>
          )
        }
        return (
          <View key={list.id}>
            <SectionHeader
              title={list.title}
              onPress={() => pushOnce(router, categoryHref(list.id, segments))}
            />
            {position >= drawn ? (
              <View style={{ height: rankedHeight }} />
            ) : state?.status === "ready" && "shows" in state ? (
              <Arrive>
                <ShowShelf
                  shows={state.shows
                    .slice(0, list.shelf)
                    .map((show, index) => ({
                      key: show.appleId,
                      imageUrl: show.imageUrl,
                      title: show.title,
                      caption: show.author,
                      rank: index + 1,
                      ...hrefFor(show),
                    }))}
                />
              </Arrive>
            ) : (
              <ShelfSkeleton ranked />
            )}
          </View>
        )
      })}
    </>
  )
}
