// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { CloudOff } from "lucide-react-native"
import { useMemo } from "react"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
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
import { ShelfSkeleton } from "./ShelfSkeleton"
import { ShowShelf } from "./ShowShelf"
import { useChart, useForYouState } from "./discoverHooks"
import { useShows } from "./hooks"
import { useChartLists } from "./useChartLists"

/** How many of the top chart the "Top Shows" shelf holds; the chart page has all of it. */
const TOP_SHELF = 25

/**
 * What New shows: a grid of the "Latest Episodes >" of the followed shows, then, Apple's way,
 * the featured cards, "Top Shows >" with ranks, "For You >" (one shelf per category you
 * follow), a chart for every other category and the tiles. It is the New tab's scroll view:
 * pulling down reads the feeds and retries the chart lists that failed or are old.
 */
export function DiscoverBrowse() {
  const router = useRouter()
  const segments = useSegments()
  const hrefFor = useChartHref()
  const { suggestions: forYou, picks, loaded: forYouLoaded } = useForYouState()
  const top = useChart(TOP_CHART)
  const topShows = top.data ?? []
  const cards = featuredCards(topShows, forYou)
  // The lists under "For You": New has its own "Top Shows" and shows the "For You" categories
  // above, so neither comes twice. They load in groups after the followed shows are known,
  // so the cards and "Top Shows" above never wait for them.
  const shows = useShows()
  const lists = useMemo(() => {
    const followed = shows.data ?? []
    // While For You loads every pick is left out, so the planned lists hold still. Once it
    // has loaded only the categories it drew are, so a pick whose chart failed still gets
    // its "Top in ..." list.
    const omit = [TOP_CHART, ...forYouOmit(picks, forYou, forYouLoaded)]
    return planChartLists(followed, "new", omit)
  }, [shows.data, picks, forYou, forYouLoaded])
  const charts = useChartLists(
    lists.map((list) => list.id),
    !shows.loading,
  )
  // "Trending Episodes" sits right under "Top Shows", as in Apple Podcasts.
  const episodeLists = lists.filter((list) => list.kind === "episodes")
  const showLists = lists.filter((list) => list.kind !== "episodes")
  const sections = (
    <View>
      {/* The cards' place comes first, loading or not, so "Top Shows" stays where it is. */}
      {cards.length > 0 ? (
        <Arrive>
          <View className="pt-7">
            <FeaturedCards cards={cards} />
          </View>
        </Arrive>
      ) : top.loading ? (
        <View className="pt-7">
          <FeaturedSkeleton />
        </View>
      ) : null}

      {top.loading ? (
        <>
          <SectionHeader title="Top Shows" />
          <ShelfSkeleton ranked />
        </>
      ) : top.error ? (
        <View className="px-safe-or-4 plus:px-safe-or-5">
          <EmptyState
            icon={CloudOff}
            tone="error"
            title="Couldn't load the charts"
            body={top.error}
            action={{
              label: "Try again",
              onPress: () => {
                charts.retry()
                top.retry()
              },
            }}
          />
        </View>
      ) : null}

      {topShows.length > 0 ? (
        <Arrive>
          <SectionHeader
            title="Top Shows"
            onPress={() => pushOnce(router, categoryHref(TOP_CHART, segments))}
          />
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
      ) : null}

      <ChartShelves lists={episodeLists} states={charts.states} quiet />

      {forYou.map((suggestion, index) => (
        <Arrive key={suggestion.category.id}>
          <SectionHeader
            title={index === 0 ? "For You" : suggestion.category.name}
            onPress={() =>
              pushOnce(router, categoryHref(suggestion.category.id, segments))
            }
          />
          <Text
            className="text-muted-foreground px-safe-or-4 plus:px-safe-or-5 -mt-2 mb-3 text-base"
            numberOfLines={3}
            maxFontSizeMultiplier={1.5}
          >
            {index === 0 ? `${suggestion.category.name}. ` : ""}Because you
            follow {suggestion.because}
          </Text>
          <ShowShelf
            shows={suggestion.shows.map((show) => ({
              key: show.appleId,
              imageUrl: show.imageUrl,
              title: show.title,
              caption: show.author,
              ...hrefFor(show),
            }))}
          />
        </Arrive>
      ))}

      <ChartShelves lists={showLists} states={charts.states} />

      <SectionHeader title="Categories" />
      <CategoryTiles />
    </View>
  )
  return (
    <LatestGrid
      shows={shows.data ?? []}
      onRefresh={() => {
        charts.retry()
        top.retry()
      }}
      footer={sections}
    />
  )
}
