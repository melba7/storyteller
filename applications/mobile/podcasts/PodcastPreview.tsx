// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { CloudOff } from "lucide-react-native"
import { useEffect, useMemo, useRef, useState } from "react"
import { FlatList, View } from "react-native"

import { Text } from "@/components/ui/text"
import { useIsFocused } from "@/hooks/useIsFocused"
import { findShowByFeed } from "@/modules/podcasts/applePodcasts"
import { listEpisodes } from "@/modules/podcasts/db"
import { fetchFeed, subscribe } from "@/modules/podcasts/dbFeeds"
import { statusBarOnWash } from "@/modules/podcasts/headerWash"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { adoptFollowedPreview } from "@/modules/podcasts/playerInstance"
import {
  type EpisodeTarget,
  type Preview,
  findEpisodeIndex,
  matchEpisodeId,
  previewFromFeed,
} from "@/modules/podcasts/preview"
import { episodeHref, showHref } from "@/modules/podcasts/routes"
import { showShare } from "@/modules/podcasts/share"

import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { PreviewLoading } from "./PreviewLoading"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { SectionHeader } from "./SectionHeader"
import { shareContent } from "./ShareButton"
import { ShowHeader } from "./ShowHeader"
import { useShows } from "./hooks"
import { useBarOverPicture } from "./useBarOverPicture"
import { closeOpenRow } from "./useSwipeRow"

/**
 * A show read from its feed without saving it: the header with Follow, and the episodes
 * with Play. Following saves it and swaps this page for the show's own page. A show that is
 * already followed goes straight to its page.
 */
export function PodcastPreview({
  feedUrl,
  episode = {},
  image,
}: {
  feedUrl: string
  /** The picture of the tile this page zoomed out of, shown while the feed is read. */
  image?: string | undefined
  /** The episode a search result meant, to scroll to and mark. */
  episode?: EpisodeTarget
}) {
  const router = useRouter()
  const segments = useSegments()
  const shows = useShows()
  // The list scrolls under the transparent header: a row scrolled to must land below it.
  const { barHeight, titleInBar, onTitleBottom, onScroll } = useBarOverPicture()
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [following, setFollowing] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const left = useRef(false)
  // Following only moves on to the show's page while this page is still the one on screen.
  const isFocused = useIsFocused()
  const focused = useRef(isFocused)
  focused.current = isFocused
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const list = useRef<FlatList<StoredEpisode>>(null)
  const scrolled = useRef(false)
  const { guid, audioUrl, title } = episode
  const target = useMemo(
    () =>
      preview
        ? findEpisodeIndex(preview.episodes, { guid, audioUrl, title })
        : -1,
    [preview, guid, audioUrl, title],
  )

  useEffect(() => {
    let current = true
    setPreview(null)
    setError(null)
    if (!feedUrl) {
      setError("No show was chosen. Go back and pick one.")
      return
    }
    fetchFeed(feedUrl).then(
      (feed) => {
        if (current) setPreview(previewFromFeed(feedUrl, feed))
      },
      (cause: unknown) => {
        if (current) setError(readableError(cause))
      },
    )
    return () => {
      current = false
    }
  }, [feedUrl, attempt])

  const followed = useMemo(
    // The same key following uses, so an http or www spelling still finds the followed show.
    () => findShowByFeed(shows.data ?? [], feedUrl),
    [shows.data, feedUrl],
  )

  // Scrolls to the episode a search result meant, once the list is there.
  useEffect(() => {
    if (target < 0 || scrolled.current) return
    // Marked done only when it runs: a header height change in between clears this timer, and
    // the next run sets a new one.
    const timer = setTimeout(() => {
      scrolled.current = true
      list.current?.scrollToIndex({
        index: target,
        animated: true,
        viewOffset: barHeight,
      })
    }, 100)
    return () => clearTimeout(timer)
  }, [target, barHeight])

  // Replaces this page with the show's own, once, when the show is in the library. An episode
  // this page was opened for (a Top Episodes row) goes to the library's page for that episode,
  // when there is one; otherwise to the show's page.
  useEffect(() => {
    if (!followed || !isFocused || left.current) return
    left.current = true
    adoptFollowedPreview(followed.id).catch(() => {})
    const named = Boolean(guid || audioUrl || title)
    const show = showHref(segments, followed.id)
    if (!named) {
      router.replace(show)
      return
    }
    listEpisodes(followed.id).then(
      (episodes) => {
        if (!mounted.current) return
        const id = matchEpisodeId(episodes, { guid, audioUrl, title })
        router.replace(id ? episodeHref(segments, id) : show)
      },
      () => {
        if (mounted.current) router.replace(show)
      },
    )
  }, [followed, isFocused, router, segments, guid, audioUrl, title])

  async function follow() {
    if (following) return
    setFollowing(true)
    setProblem(null)
    try {
      const show = await subscribe(feedUrl)
      // A preview episode that is playing now has a library twin: keep its place there.
      await adoptFollowedPreview(show.id).catch(() => {})
      if (!left.current && mounted.current && focused.current) {
        left.current = true
        router.replace(showHref(segments, show.id))
      }
    } catch (cause) {
      setProblem(readableError(cause))
      setFollowing(false)
    }
  }

  return (
    <>
      {error ? (
        <BelowBar>
          <EmptyState
            icon={CloudOff}
            title="This show didn't open"
            body={error}
            action={{
              label: "Try Again",
              onPress: () => setAttempt((n) => n + 1),
            }}
          />
        </BelowBar>
      ) : !preview && image ? (
        <PreviewLoading image={image} />
      ) : !preview ? (
        <BelowBar>
          <RowsSkeleton episodes />
        </BelowBar>
      ) : (
        <FlatList<StoredEpisode>
          ref={list}
          className="bg-background flex-1"
          onScrollBeginDrag={closeOpenRow}
          onScrollToIndexFailed={({ averageItemLength, index }) => {
            // The row isn't drawn yet: go roughly there, then to the row itself.
            list.current?.scrollToOffset({
              offset: averageItemLength * index,
              animated: false,
            })
            setTimeout(
              () =>
                list.current?.scrollToIndex({
                  index,
                  animated: true,
                  viewOffset: barHeight,
                }),
              150,
            )
          }}
          data={preview.episodes}
          initialNumToRender={6}
          maxToRenderPerBatch={4}
          windowSize={7}
          keyExtractor={(episode) => episode.id}
          contentInsetAdjustmentBehavior="automatic"
          scrollEventThrottle={32}
          onScroll={onScroll}
          ListHeaderComponent={
            <>
              <ShowHeader
                show={preview.show}
                problem={problem}
                onFollow={follow}
                busy={following}
                episodes={preview.episodes}
                barHeight={barHeight}
                onTitleBottom={onTitleBottom}
              />
              <SectionHeader title="Episodes" />
            </>
          }
          ListEmptyComponent={
            <Text className="text-muted-foreground px-safe-or-4 plus:px-safe-or-5 py-6 text-center text-sm">
              This feed has no episodes yet.
            </Text>
          }
          renderItem={({ item, index }) => (
            <View className="px-safe-or-4 plus:px-safe-or-5">
              <EpisodeRow
                artwork
                episode={item}
                show={preview.show}
                openable={false}
                highlighted={index === target}
              />
            </View>
          )}
        />
      )}
      {/* White clock and battery while the coloured header is under the bar. */}
      {statusBarOnWash({
        focused: isFocused,
        hasData: Boolean(preview),
        titleInBar,
      }) ? (
        <StatusBar style="light" verticalBarBehaviorIOS="automatic" />
      ) : null}
      <ScreenBar
        title={preview?.show.title ?? "Podcast"}
        titleHidden={
          preview ? !titleInBar : Boolean(image) && !error
        }
        right={
          preview ? (
            <Stack.Toolbar.Menu
              icon="ellipsis"
              accessibilityLabel="More for this show"
            >
              <Stack.Toolbar.MenuAction
                icon="plus.circle"
                disabled={following}
                onPress={() => void follow()}
              >
                Follow
              </Stack.Toolbar.MenuAction>
              <Stack.Toolbar.MenuAction
                icon="square.and.arrow.up"
                onPress={() => void shareContent(() => showShare(preview.show))}
              >
                Share
              </Stack.Toolbar.MenuAction>
            </Stack.Toolbar.Menu>
          ) : undefined
        }
      />
    </>
  )
}
