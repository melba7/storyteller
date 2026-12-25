// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { CloudOff, Podcast } from "lucide-react-native"
import { RefreshControl, ScrollView, View } from "react-native"

import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { SPACE } from "@/apple-look/look"
import { BelowFirstScreen } from "@/apple-look/useWhenSeen"
import { updateCadence } from "@/modules/podcasts/homeLook"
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

import { useOpenPreview } from "./ChartRow"
import { ContinueShelf, ContinueSkeleton } from "./ContinueShelf"
import { EmptyState } from "./EmptyState"
import { EpisodeCardShelf, EpisodeCardsSkeleton } from "./EpisodeCardShelf"
import { QueueShelf } from "./QueueShelf"
import { ReadyBar } from "./ReadyBar"
import { ScreenBar } from "./ScreenBar"
import { ShelfHeading } from "./ShelfHeading"
import { ShowShelf, ShowShelfSkeleton } from "./ShowShelf"
import { useShowActivity } from "./hooks"
import { useHome } from "./useHome"
import { useStatusBarStyle } from "./usePodcastsTheme"
import { useRefreshShows } from "./useRefreshShows"

/**
 * The Home tab, what is Mo's own: "New Episodes >" as big cards, "Continue Playing >", "Your Top
 * Shows >", "Up Next >" with what is ready for the ride, and "You Might Like >". Without a
 * connection "On Your Phone" comes first. The charts and the categories are on New. Pull down to
 * read the feeds again.
 */
export function Home() {
  const statusBarStyle = useStatusBarStyle()
  const router = useRouter()
  const segments = useSegments()
  const openPreview = useOpenPreview()
  const { refreshing, problem, refresh } = useRefreshShows()
  const activity = useShowActivity().data
  const { shows, showById, loading, has, ...home } = useHome()
  const go = (href: string) => () => pushOnce(router, href)
  // The first heading stands close under the switch, and what is wrong is said there.
  const headings = [
    has.onPhone && "phone",
    (loading || has.newEpisodes) && "new",
    has.continuePlaying && "continue",
    has.topShows && "top",
  ]
  const firstOne = headings.find((name) => name !== false)
  const heading = (name: string) =>
    name === firstOne
      ? { first: true, line: problem ?? has.offlineLine, alert: true }
      : {}

  return (
    <>
      <ScrollView
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: SPACE.shelves }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
          />
        }
      >
        <SectionSwitch current="podcasts" />
        {shows.error ? (
          // A library that could not be read is not an empty one.
          <EmptyState
            icon={CloudOff}
            tone="error"
            title="Couldn't read your shows"
            body={shows.error}
            action={{ label: "Try Again", onPress: () => void refresh() }}
          />
        ) : has.emptyState ? (
          <EmptyState
            icon={Podcast}
            title="No podcasts yet"
            body="Search for a show, or paste its RSS or Apple Podcasts link."
            action={{
              label: "Find a Podcast",
              onPress: () => router.navigate(SEARCH_HREF),
            }}
          />
        ) : null}

        {has.onPhone ? (
          <>
            <ShelfHeading title="On Your Phone" {...heading("phone")} />
            <EpisodeCardShelf
              entries={home.onPhone}
              showById={showById}
              from="downloads"
            />
          </>
        ) : null}

        {loading || has.newEpisodes ? (
          <>
            <ShelfHeading
              title="New Episodes"
              {...heading("new")}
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

        {loading || has.continuePlaying ? (
          <>
            <ShelfHeading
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

        <BelowFirstScreen value={!loading}>
          {loading || has.topShows ? (
            <>
              <ShelfHeading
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
                    }
                  })}
                />
              )}
            </>
          ) : null}

          {has.upNext ? (
            <>
              <ShelfHeading title="Up Next" onPress={go(upNextHref(segments))}>
                {/* Its button is 44 high around one line of words. */}
                <View style={{ marginVertical: -12 }}>
                  <ReadyBar />
                </View>
              </ShelfHeading>
              <QueueShelf queue={home.queue} />
            </>
          ) : null}

          {has.mightLike ? (
            <>
              <ShelfHeading
                title="You Might Like"
                onPress={() => router.navigate(NEW_HREF)}
              />
              <ShowShelf
                shows={home.mightLike.map((show) => ({
                  key: show.feedUrl,
                  imageUrl: show.imageUrl,
                  title: show.title,
                  caption: show.author,
                  onPress: () => openPreview(show.feedUrl),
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
