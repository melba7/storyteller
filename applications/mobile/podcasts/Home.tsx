// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { CloudOff, Podcast } from "lucide-react-native"
import { useMemo } from "react"
import { RefreshControl, ScrollView, View } from "react-native"

import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { BelowFirstScreen } from "@/apple-look/useWhenSeen"
import { Text } from "@/components/ui/text"
import { planChartLists } from "@/modules/podcasts/chartLists"
import { homeSections } from "@/modules/podcasts/connection"
import { topShowCaption, updateCadence } from "@/modules/podcasts/homeLook"
import { badgeCount } from "@/modules/podcasts/libraryView"
import { onPhoneEntries } from "@/modules/podcasts/onPhone"
import {
  NEW_HREF,
  SEARCH_HREF,
  pushOnce,
  showHref,
  showsHref,
  upNextHref,
} from "@/modules/podcasts/routes"

import { CategoryTiles } from "./CategoryTiles"
import { useOpenPreview } from "./ChartRow"
import { ChartShelves } from "./ChartShelves"
import { EmptyState } from "./EmptyState"
import { ReadyBar } from "./ReadyBar"
import { ScreenBar } from "./ScreenBar"
import { SectionHeader } from "./SectionHeader"
import { ShelfSkeleton } from "./ShelfSkeleton"
import { ShowShelf } from "./ShowShelf"
import { UpNextShelf } from "./UpNextShelf"
import { UpNextSkeleton } from "./UpNextSkeleton"
import { useEpisodesByIds, useShowActivity, useShows } from "./hooks"
import { useChartLists } from "./useChartLists"
import { useOffline } from "./useConnection"
import { useFinishedDownloads } from "./useDownloads"
import {
  useShowDates,
  useTopShows,
  useUpNextShelf,
  useYouMightLike,
} from "./useHome"
import { usePageFrame } from "./usePageFrame"
import { useStatusBarStyle } from "./usePodcastsTheme"
import { useRefreshShows } from "./useRefreshShows"

/**
 * The Home tab: "Up Next >" (a shelf of cards: episodes in progress, then the newest unplayed
 * one of each show), "Your Top Shows >" and "You Might Like >", then Apple's charts (Top Shows and eight
 * categories) and the category tiles. Pull down to refresh the feeds and retry the charts.
 */
export function Home() {
  const statusBarStyle = useStatusBarStyle()
  const frame = usePageFrame()
  const router = useRouter()
  const segments = useSegments()
  const openPreview = useOpenPreview()
  const refresh = useRefreshShows()
  const shows = useShows()
  const showById = new Map((shows.data ?? []).map((show) => [show.id, show]))
  const shelfQuery = useUpNextShelf()
  const shelfData = shelfQuery.data
  const shelf = shelfData ?? []
  const top = useTopShows()
  const dates = useShowDates()
  const mightLike = useYouMightLike()
  // The charts wait for the followed shows, because those decide which categories come first.
  const lists = useMemo(
    () => planChartLists(shows.data ?? [], "home"),
    [shows.data],
  )
  const activity = useShowActivity().data
  // A library that could not be read is not an empty one.
  const noShows =
    !shows.loading && !shows.error && (shows.data ?? []).length === 0
  // A failed read must not leave the loading shapes up for ever.
  const upNextLoading =
    !noShows && (shows.loading || (!shelfData && !shelfQuery.error))
  const offline = useOffline()
  const charts = useChartLists(
    lists.map((list) => list.id),
    !shows.loading && !offline,
  )
  // With no connection Home leads with what is on the phone.
  // Only finished downloads: the whole of Home must not draw again at every progress step.
  const downloads = useFinishedDownloads()
  const finished = useMemo(
    () => (offline ? downloads : []),
    [offline, downloads],
  )
  const downloadedEpisodes = useEpisodesByIds(
    useMemo(() => finished.map((info) => info.episodeId), [finished]),
  )
  const onPhone = useMemo(
    () =>
      onPhoneEntries(
        finished,
        downloadedEpisodes.data ?? [],
        new Set((shelfData ?? []).map((entry) => entry.episode.id)),
      ),
    [finished, downloadedEpisodes.data, shelfData],
  )
  const section = homeSections({
    offline,
    empty: noShows,
    shelf: shelf.length,
    onPhone: onPhone.length,
    topShows: top.length,
    mightLike: mightLike.length,
  })

  return (
    <>
      <ScrollView
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refresh.refreshing}
            onRefresh={() => {
              charts.retry()
              void refresh.refresh()
            }}
          />
        }
      >
        <SectionSwitch current="podcasts" />
        {refresh.problem ? (
          <View
            className="bg-destructive/10 mt-2 rounded-xl p-3"
            style={{ marginLeft: frame.left, marginRight: frame.right }}
          >
            <Text
              className="text-destructive text-sm"
              accessibilityRole="alert"
            >
              {refresh.problem}
            </Text>
          </View>
        ) : null}
        {section.offlineLine ? (
          <Text
            className="text-muted-foreground px-safe-or-4 plus:px-safe-or-5 pt-3 text-sm"
            accessibilityRole="alert"
          >
            {section.offlineLine}
          </Text>
        ) : null}
        {shows.error ? (
          <View className="px-safe-or-4 plus:px-safe-or-5">
            <EmptyState
              icon={CloudOff}
              tone="error"
              title="Couldn't read your shows"
              body={shows.error}
              action={{
                label: "Try again",
                onPress: () => {
                  charts.retry()
                  void refresh.refresh()
                },
              }}
            />
          </View>
        ) : null}
        {section.emptyState ? (
          <View className="px-safe-or-4 plus:px-safe-or-5">
            <EmptyState
              icon={Podcast}
              title="No podcasts yet"
              body="Search for a show, or paste its RSS or Apple Podcasts link."
              action={{
                label: "Find a podcast",
                onPress: () => router.navigate(SEARCH_HREF),
              }}
            />
          </View>
        ) : null}
        {upNextLoading || section.upNext ? (
          <>
            <SectionHeader
              title="Up Next"
              onPress={() => pushOnce(router, upNextHref(segments))}
            />
            <ReadyBar inset />
            {upNextLoading ? (
              <UpNextSkeleton />
            ) : (
              <UpNextShelf entries={shelf} showById={showById} />
            )}
          </>
        ) : null}
        {section.onPhone ? (
          <>
            <SectionHeader title="On Your Phone" />
            <UpNextShelf entries={onPhone} showById={showById} />
          </>
        ) : null}
        {shows.loading ? (
          <>
            <SectionHeader title="Your Top Shows" />
            <ShelfSkeleton />
          </>
        ) : section.topShows ? (
          <>
            <SectionHeader
              title="Your Top Shows"
              onPress={() => pushOnce(router, showsHref(segments))}
            />
            <ShowShelf
              shows={top.map((show) => ({
                key: show.id,
                imageUrl: show.imageUrl,
                title: topShowCaption(show),
                caption: updateCadence(dates?.get(show.id) ?? [], Date.now()),
                href: showHref(segments, show.id),
                unplayed: badgeCount(activity?.[show.id], show.addedAt),
              }))}
            />
          </>
        ) : null}
        {section.mightLike ? (
          <>
            <SectionHeader
              title="You Might Like"
              onPress={() => router.navigate(NEW_HREF)}
            />
            <ShowShelf
              shows={mightLike.map((show) => ({
                key: show.feedUrl,
                imageUrl: show.imageUrl,
                title: show.title,
                caption: show.author,
                onPress: () => openPreview(show.feedUrl),
              }))}
            />
          </>
        ) : null}
        {section.charts ? (
          <BelowFirstScreen value={section.upNext || section.topShows}>
            <ChartShelves lists={lists} states={charts.states} />
            <SectionHeader title="Browse Categories" />
            <CategoryTiles />
          </BelowFirstScreen>
        ) : null}
      </ScrollView>
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      <ScreenBar large account title="Home" />
    </>
  )
}
