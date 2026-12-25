// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { CloudOff } from "lucide-react-native"
import { useMemo } from "react"
import { View } from "react-native"

import { SPACE } from "@/apple-look/look"
import { forYouOmit } from "@/modules/podcasts/categories"
import { planChartLists } from "@/modules/podcasts/chartLists"
import { TOP_CHART } from "@/modules/podcasts/charts"
import { featuredCards } from "@/modules/podcasts/featured"
import { categoryHref, pushOnce } from "@/modules/podcasts/routes"

import { Arrive } from "./Arrive"
import { CategoryTiles } from "./CategoryTiles"
import { useChartHref } from "./ChartRow"
import { ChartShelves } from "./ChartShelves"
import { EmptyState } from "./EmptyState"
import { FeaturedCards, FeaturedSkeleton } from "./FeaturedCards"
import { LatestGrid } from "./LatestGrid"
import { SectionHeader } from "./SectionHeader"
import { ShowShelf, ShowShelfSkeleton } from "./ShowShelf"
import { useChart, useForYouState } from "./discoverHooks"
import { useShows } from "./hooks"
import { useChartLists } from "./useChartLists"

/** How many of the top chart the "Top Shows" shelf holds; the chart page has all of it. */
const TOP_SHELF = 25

/**
 * What New shows: a grid of the "Latest Episodes >" of the followed shows, then the featured
 * shows, "Top Shows >", "Trending Episodes >", "For You >", the charts of the categories Mo
 * follows, and the tiles of all categories, which open every other chart. This is the only page
 * with charts. Pulling down reads the feeds and retries the charts that failed or are old.
 */
export function DiscoverBrowse() {
  const router = useRouter()
  const segments = useSegments()
  const hrefFor = useChartHref()
  const forYou = useForYouState()
  const top = useChart(TOP_CHART)
  const topShows = top.data ?? []
  const cards = featuredCards(topShows, forYou.suggestions)
  const mine = forYou.suggestions[0]
  const wanted = forYou.picks[0]
  const shows = useShows()
  // The category under "For You" does not come again below. The lists load after the followed
  // shows are known, so the featured shows and "Top Shows" never wait for them.
  const lists = useMemo(() => {
    const omit = forYouOmit(
      wanted ? [wanted] : [],
      mine ? [mine] : [],
      forYou.loaded,
    )
    return planChartLists(shows.data ?? [], [TOP_CHART, ...omit])
  }, [shows.data, wanted, mine, forYou.loaded])
  const charts = useChartLists(
    lists.map((list) => list.id),
    !shows.loading,
  )
  const open = (id: string) => () =>
    pushOnce(router, categoryHref(id, segments))

  function again() {
    charts.retry()
    top.retry()
    forYou.retry()
  }

  return (
    <LatestGrid
      shows={shows.data ?? []}
      onRefresh={again}
      footer={
        <View>
          {/* The featured shows keep their place, loading or not, so what is under them stays. */}
          {cards.length > 0 ? (
            <Arrive>
              <View style={{ paddingTop: SPACE.shelves }}>
                <FeaturedCards cards={cards} />
              </View>
            </Arrive>
          ) : top.loading ? (
            <View style={{ paddingTop: SPACE.shelves }}>
              <FeaturedSkeleton />
            </View>
          ) : null}

          {topShows.length > 0 ? (
            <Arrive>
              <SectionHeader title="Top Shows" onPress={open(TOP_CHART)} />
              <ShowShelf
                shows={topShows.slice(0, TOP_SHELF).map((show, index) => ({
                  key: show.appleId,
                  imageUrl: show.imageUrl,
                  title: show.title,
                  caption: show.author,
                  rank: index + 1,
                  ...hrefFor(show),
                }))}
              />
            </Arrive>
          ) : top.loading ? (
            <>
              <SectionHeader title="Top Shows" />
              <ShowShelfSkeleton ranked />
            </>
          ) : top.error ? (
            <EmptyState
              icon={CloudOff}
              tone="error"
              title="The Charts Couldn’t Be Loaded"
              body={top.error}
              action={{ label: "Try Again", onPress: again }}
            />
          ) : null}

          <ChartShelves
            lists={lists.filter((list) => list.kind === "episodes")}
            states={charts.states}
          />

          {mine ? (
            <Arrive>
              <SectionHeader
                title="For You"
                line={`${mine.category.name}, because you follow ${mine.because}`}
                onPress={open(mine.category.id)}
              />
              <ShowShelf
                shows={mine.shows.map((show) => ({
                  key: show.appleId,
                  imageUrl: show.imageUrl,
                  title: show.title,
                  caption: show.author,
                  ...hrefFor(show),
                }))}
              />
            </Arrive>
          ) : wanted && !forYou.loaded ? (
            <>
              <SectionHeader
                title="For You"
                line={`${wanted.category.name}, because you follow ${wanted.because}`}
              />
              <ShowShelfSkeleton />
            </>
          ) : null}

          <ChartShelves
            lists={lists.filter((list) => list.kind === "shows")}
            states={charts.states}
          />

          <SectionHeader title="Categories" />
          <CategoryTiles />
        </View>
      }
    />
  )
}
