// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { CloudOff, Podcast, WifiOff } from "lucide-react-native"
import {
  RefreshControl,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native"

import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { SPACE } from "@/apple-look/look"
import { BelowFirstScreen } from "@/apple-look/useWhenSeen"
import { rideBesideHeading, updateCadence } from "@/modules/podcasts/homeLook"
import { badgeCount } from "@/modules/podcasts/libraryView"
import {
  NEW_HREF,
  SEARCH_HREF,
  historyHref,
  latestHref,
  pushOnce,
  showHref,
  showsHref,
  upNextHref,
} from "@/modules/podcasts/routes"

import { useChartHref } from "./ChartRow"
import { ContinueShelf, ContinueSkeleton } from "./ContinueShelf"
import { EmptyState } from "./EmptyState"
import {
  EpisodeCardShelf,
  EpisodeCardsSkeleton,
  NextCards,
} from "./EpisodeCardShelf"
import { InTheRoom, useFreeHeight } from "./ListState"
import { ReadyBar } from "./ReadyBar"
import { ScreenBar } from "./ScreenBar"
import { SectionHeader } from "./SectionHeader"
import { ShowShelf, ShowShelfSkeleton } from "./ShowShelf"
import { useShowActivity } from "./hooks"
import { useHeldPlace } from "./useHeldPlace"
import { useHome } from "./useHome"
import { usePageFrame } from "./usePageFrame"
import { useStatusBarStyle } from "./usePodcastsTheme"
import { useRefreshShows } from "./useRefreshShows"

/**
 * The Home tab, what is Mo's own: "Up Next >" as big cards, with what is ready for the ride at the
 * end of that row or under it, "Continue Playing >", "Your Top Shows >" and "You Might Like >". The newest episodes are on
 * New, which the app opens on; here they stand only while nothing is queued. Without a connection
 * "On Your Phone" comes first. Pull down to read the feeds again.
 */
export function Home() {
  const statusBarStyle = useStatusBarStyle()
  const router = useRouter()
  const segments = useSegments()
  const hrefFor = useChartHref()
  const { left, right, width } = usePageFrame()
  const { fontScale } = useWindowDimensions()
  const { refreshing, problem, refresh } = useRefreshShows()
  const activity = useShowActivity().data
  const held = useHeldPlace()
  const room = useFreeHeight()
  const { shows, showById, loading, has, ...home } = useHome()
  const go = (href: string) => () => pushOnce(router, href)
  // The first heading stands close under the switch, and what is wrong is said there.
  const headings = [
    has.onPhone && "phone",
    has.upNext && "queue",
    has.latest && "latest",
    has.continuePlaying && "continue",
    has.topShows && "top",
  ]
  const firstOne = headings.find((name) => name !== false)
  const heading = (name: string) =>
    name === firstOne
      ? { first: true, line: problem ?? has.offlineLine ?? undefined }
      : {}
  // A line under the heading keeps the ride's own there too.
  const rideAtEnd =
    rideBesideHeading(width, fontScale) && !heading("queue").line

  return (
    <>
      <ScrollView
        {...held}
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          minHeight: room,
          paddingBottom: SPACE.shelves,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
          />
        }
      >
        <PageTitle account>Home</PageTitle>
        <SectionSwitch current="podcasts" />
        {shows.error ? (
          // A library that could not be read is not an empty one.
          <InTheRoom>
            <EmptyState
              icon={CloudOff}
              tone="error"
              title="Your Shows Couldn’t Be Read"
              body={shows.error}
              action={{ label: "Try Again", onPress: () => void refresh() }}
            />
          </InTheRoom>
        ) : has.emptyState ? (
          <InTheRoom>
            <EmptyState
              icon={Podcast}
              title="No Shows Yet"
              body="Search for a show, or paste its RSS or Apple Podcasts link."
              action={{
                label: "Find a Show",
                onPress: () => router.navigate(SEARCH_HREF),
              }}
            />
          </InTheRoom>
        ) : firstOne === undefined && has.offlineLine ? (
          // Nothing to say it above: no shelf has anything to show.
          <InTheRoom>
            <EmptyState
              icon={WifiOff}
              title="You’re Offline"
              body="New episodes appear when you are back online."
              action={{ label: "Try Again", onPress: () => void refresh() }}
            />
          </InTheRoom>
        ) : null}

        {has.onPhone ? (
          <>
            <SectionHeader title="On Your Phone" {...heading("phone")} />
            <EpisodeCardShelf
              entries={home.onPhone}
              showById={showById}
              from="downloads"
            />
          </>
        ) : null}

        {has.upNext ? (
          <>
            <SectionHeader
              title="Up Next"
              {...heading("queue")}
              onPress={go(upNextHref(segments))}
              {...(rideAtEnd ? { end: <ReadyBar keepsPlace atEnd /> } : {})}
            />
            {rideAtEnd ? null : (
              <View
                style={{
                  paddingLeft: left,
                  paddingRight: right,
                  // It belongs to its heading and stands close under it.
                  marginTop: 2 - SPACE.underHeading,
                  marginBottom: SPACE.underHeading - 4,
                }}
              >
                <ReadyBar keepsPlace />
              </View>
            )}
            {shows.loading || home.queue.length === 0 ? (
              <EpisodeCardsSkeleton />
            ) : (
              <NextCards queue={home.queue} showById={showById} />
            )}
          </>
        ) : null}

        {has.latest ? (
          <>
            <SectionHeader
              title="Latest Episodes"
              {...heading("latest")}
              onPress={go(latestHref(segments))}
            />
            {loading ? (
              <EpisodeCardsSkeleton />
            ) : (
              <EpisodeCardShelf
                entries={home.fresh}
                showById={showById}
                from="latest"
              />
            )}
          </>
        ) : null}

        <BelowFirstScreen value={!loading}>
          {has.continuePlaying ? (
            <>
              <SectionHeader
                title="Continue Playing"
                {...heading("continue")}
                onPress={go(historyHref(segments))}
              />
              {loading ? (
                <ContinueSkeleton />
              ) : (
                <ContinueShelf entries={home.started} showById={showById} />
              )}
            </>
          ) : null}

          {has.topShows ? (
            <>
              <SectionHeader
                title="Your Top Shows"
                {...heading("top")}
                onPress={go(showsHref(segments))}
              />
              {loading ? (
                <ShowShelfSkeleton names={false} />
              ) : (
                <ShowShelf
                  names={false}
                  shows={home.top.map((show) => {
                    const count = badgeCount(activity?.[show.id], show.addedAt)
                    const dates = home.dates?.get(show.id) ?? []
                    return {
                      key: show.id,
                      imageUrl: show.imageUrl,
                      title: show.title,
                      caption:
                        count > 0
                          ? `${count} unplayed`
                          : updateCadence(dates, Date.now()),
                      href: showHref(segments, show.id),
                      showId: show.id,
                    }
                  })}
                />
              )}
            </>
          ) : null}

          {has.mightLike ? (
            <>
              <SectionHeader
                title="You Might Like"
                onPress={() => router.navigate(NEW_HREF)}
              />
              <ShowShelf
                shows={home.mightLike.map((show) => ({
                  key: show.feedUrl,
                  imageUrl: show.imageUrl,
                  title: show.title,
                  caption: show.author,
                  ...hrefFor(show),
                }))}
              />
            </>
          ) : null}
        </BelowFirstScreen>
      </ScrollView>
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      <ScreenBar large account title="Home" />
    </>
  )
}
