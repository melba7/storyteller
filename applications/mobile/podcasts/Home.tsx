// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { Podcast } from "lucide-react-native"
import { useMemo } from "react"
import { RefreshControl, ScrollView, View } from "react-native"

import { Text } from "@/components/ui/text"
import { planChartLists } from "@/modules/podcasts/chartLists"
import { topShowCaption, updateCadence } from "@/modules/podcasts/homeLook"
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
import { SectionMenuButton } from "./SectionMenu"
import { ShowShelf } from "./ShowShelf"
import { UpNextShelf } from "./UpNextShelf"
import { useEpisodesByIds, useShows } from "./hooks"
import { useChartLists } from "./useChartLists"
import { useOffline, useRecheckWhenOffline } from "./useConnection"
import { useDownloadMap } from "./useDownloads"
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
  const shelfData = useUpNextShelf().data
  const shelf = shelfData ?? []
  const top = useTopShows()
  const dates = useShowDates()
  const mightLike = useYouMightLike()
  // The charts wait for the followed shows, because those decide which categories come first.
  const lists = useMemo(
    () => planChartLists(shows.data ?? [], "home"),
    [shows.data],
  )
  const offline = useOffline()
  useRecheckWhenOffline(offline)
  const charts = useChartLists(
    lists.map((list) => list.id),
    !shows.loading && !offline,
  )
  // With no connection Home leads with what is on the phone.
  const downloads = useDownloadMap()
  const finished = useMemo(
    () =>
      offline
        ? Object.values(downloads).filter((info) => info.state === "downloaded")
        : [],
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
  const empty = !shows.loading && (shows.data ?? []).length === 0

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
        {offline ? (
          <Text
            className="text-muted-foreground px-safe-or-4 pt-3 text-sm"
            accessibilityRole="alert"
          >
            You&apos;re offline. Showing what&apos;s on your phone.
          </Text>
        ) : null}
        {empty && mightLike.length === 0 && !offline ? (
          <EmptyState
            icon={Podcast}
            title="No podcasts yet"
            body="Search for a show, or paste its RSS or Apple Podcasts link."
            action={{
              label: "Find a podcast",
              onPress: () => router.navigate(SEARCH_HREF),
            }}
          />
        ) : null}
        {shelf.length > 0 ? (
          <>
            <SectionHeader
              title="Up Next"
              onPress={() => pushOnce(router, upNextHref(segments))}
            />
            <ReadyBar inset />
            <UpNextShelf entries={shelf} showById={showById} />
          </>
        ) : null}
        {offline && onPhone.length > 0 ? (
          <>
            <SectionHeader title="On Your Phone" />
            <UpNextShelf entries={onPhone} showById={showById} />
          </>
        ) : null}
        {top.length > 0 ? (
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
              }))}
            />
          </>
        ) : null}
        {!offline && mightLike.length > 0 ? (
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
        {offline ? null : (
          <>
            <ChartShelves lists={lists} states={charts.states} />
            <SectionHeader title="Browse Categories" />
            <CategoryTiles />
          </>
        )}
      </ScrollView>
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      <ScreenBar
        large
        account
        title="Home"
        left={
          <Stack.Toolbar.View>
            <SectionMenuButton current="podcasts" />
          </Stack.Toolbar.View>
        }
      />
    </>
  )
}
