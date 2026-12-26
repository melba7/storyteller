// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useTheme } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { CloudOff, SearchX } from "lucide-react-native"
import { type ReactNode, useCallback, useEffect, useMemo, useRef } from "react"
import { FlatList, View } from "react-native"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { ToneProvider, useTone } from "@/apple-look/Tone"
import { colorOf } from "@/apple-look/tone"
import { useCoverColors } from "@/apple-look/useCoverColors"
import { Text } from "@/components/ui/text"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { FEED_GONE } from "@/modules/podcasts/nativeError"
import {
  type EpisodeTarget,
  type Preview,
  findEpisodeIndex,
  previewFromFeed,
} from "@/modules/podcasts/preview"
import { showShare } from "@/modules/podcasts/share"
import { PLAIN_PAGE, whiteClock } from "@/modules/podcasts/showPage"

import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { shareContent } from "./ShareButton"
import { websiteItem } from "./ShowBarButtons"
import { EpisodesHeading, HERE_SHOW } from "./ShowEpisodes"
import { ShowHeader, ShowPane } from "./ShowHeader"
import { TopShade } from "./TopShade"
import { useArtworkColor } from "./useArtworkColor"
import { useBarOverPicture } from "./useBarOverPicture"
import { useClearTop } from "./useClearTop"
import { useHeldPlace } from "./useHeldPlace"
import { usePageFrame } from "./usePageFrame"
import { usePreview } from "./usePreview"
import { closeOpenRow } from "./useSwipeRow"

/**
 * The page of a show that is not followed: the same as a followed one's, with "+" to follow. It is
 * read from the feed and not saved, and until the feed is there the page stands with the cover that
 * was tapped and quiet shapes. Following saves the show and swaps this page for its own.
 */
export function PodcastPreview({
  feedUrl,
  episode = {},
  image,
}: {
  feedUrl: string
  /** The picture of the tile this page zoomed out of. */
  image?: string | undefined
  /** The episode a search result meant, to scroll to and mark. */
  episode?: EpisodeTarget
}) {
  const { dark } = useTheme()
  const { preview, error, again, follow, following, problem, isFocused } =
    usePreview(feedUrl, episode)
  const { barHeight, away, headGone, onHeadBottom, onScroll } =
    useBarOverPicture()
  const beside = useStandingFold() !== null
  const clearTop = useClearTop()
  const show = useMemo(() => {
    const read = preview?.show ?? nothingYet(feedUrl)
    // The picture that the page zoomed out of stays, or it would be swapped for its twin.
    return image ? { ...read, imageUrl: image } : read
  }, [preview, feedUrl, image])
  const colors = useCoverColors(show.imageUrl, useArtworkColor(show, false))
  const page = colors?.page ?? PLAIN_PAGE
  const head = {
    show,
    page,
    problem,
    onFollow: follow,
    busy: following,
    episodes: preview?.episodes,
    waiting: !preview,
    barHeight,
  }
  return (
    <>
      {error ? (
        <BelowBar>
          <EmptyState
            icon={error === FEED_GONE ? SearchX : CloudOff}
            title="This Show Didn’t Open"
            body={error}
            action={{ label: "Try Again", onPress: again }}
          />
        </BelowBar>
      ) : (
        <ToneProvider cover={dark ? page : null}>
          <Halves left={<ShowPane {...head} />}>
            <PreviewList
              preview={preview}
              target={episode}
              barHeight={barHeight}
              onScroll={onScroll}
              head={
                beside ? null : <ShowHeader {...head} onBottom={onHeadBottom} />
              }
            />
          </Halves>
          <TopShade
            page={dark || !headGone ? colorOf(page) : null}
            shown={away}
            barHeight={barHeight}
          />
        </ToneProvider>
      )}
      <Stack.Screen options={clearTop} />
      {/* White clock and battery while the coloured head is under them. */}
      {whiteClock({
        focused: isFocused,
        hasHead: !error,
        headGone: headGone || beside,
      }) ? (
        <StatusBar style="light" verticalBarBehaviorIOS="automatic" />
      ) : null}
      <ScreenBar
        title={preview?.show.title ?? "Show"}
        titleHidden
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
              {websiteItem(preview.show)}
            </Stack.Toolbar.Menu>
          ) : undefined
        }
      />
    </>
  )
}

/** The show before its feed was read. */
const nothingYet = (feedUrl: string) =>
  previewFromFeed(feedUrl, { title: "", description: "", episodes: [] }).show

const episodeKey = (episode: StoredEpisode) => episode.id

/** The episodes of the feed. The list scrolls to the one a search result meant, and marks it. */
function PreviewList({
  preview,
  target: { guid, audioUrl, title },
  head,
  barHeight,
  onScroll,
}: {
  preview: Preview | null
  target: EpisodeTarget
  head: ReactNode
} & Pick<ReturnType<typeof useBarOverPicture>, "barHeight" | "onScroll">) {
  const tone = useTone()
  const { left, right } = usePageFrame()
  // The head comes and goes above the rows when the phone is folded.
  const held = useHeldPlace()
  const list = useRef<FlatList<StoredEpisode>>(null)
  const scrolled = useRef(false)
  const target = useMemo(
    () =>
      preview
        ? findEpisodeIndex(preview.episodes, { guid, audioUrl, title })
        : -1,
    [preview, guid, audioUrl, title],
  )
  // The list scrolls under the transparent header: a row scrolled to must land below it.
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
  const show = preview?.show
  const renderItem = useCallback(
    ({ item, index }: { item: StoredEpisode; index: number }) =>
      show ? (
        <View style={{ paddingLeft: left, paddingRight: right }}>
          <EpisodeRow
            episode={item}
            show={show}
            here={HERE_SHOW}
            openable={false}
            highlighted={index === target}
          />
        </View>
      ) : null,
    [show, target, left, right],
  )
  return (
    <FlatList<StoredEpisode>
      ref={list}
      className="flex-1"
      style={{ backgroundColor: tone.page }}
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
      data={preview?.episodes ?? []}
      initialNumToRender={6}
      maxToRenderPerBatch={4}
      windowSize={7}
      keyExtractor={episodeKey}
      contentInsetAdjustmentBehavior="automatic"
      scrollEventThrottle={32}
      onScroll={(event) => {
        held.onScroll(event)
        onScroll(event)
      }}
      maintainVisibleContentPosition={held.maintainVisibleContentPosition}
      ListHeaderComponent={
        <>
          {head}
          <EpisodesHeading barHeight={barHeight} />
        </>
      }
      ListEmptyComponent={
        preview ? (
          <Text
            variant="second"
            style={{ color: tone.quiet, marginLeft: left, marginRight: right }}
          >
            This feed has no episodes yet.
          </Text>
        ) : (
          <RowsSkeleton place="page" episodes />
        )
      }
      renderItem={renderItem}
      strictMode
    />
  )
}
