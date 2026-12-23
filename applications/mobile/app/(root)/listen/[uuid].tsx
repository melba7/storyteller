import { skipToken } from "@reduxjs/toolkit/query"
import { router, useLocalSearchParams } from "expo-router"
import { StatusBar, useVerticalBarEdgeIOS } from "expo-status-bar"
import { ChevronDown } from "lucide-react-native"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { View, useWindowDimensions } from "react-native"
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import {
  BookPlayerChips,
  BookPlayerTopButtons,
} from "@/apple-look/BookPlayerChips"
import {
  type ChipColors,
  bookByline,
  chapterCount,
  playerShade,
} from "@/apple-look/bookPlayerChips"
import {
  BookPlayerScrubber,
  BookPlayerTitle,
} from "@/apple-look/BookPlayerDetails"
import { BookTransport } from "@/apple-look/BookTransport"
import { PlayerSkeleton } from "@/apple-look/PlayerSkeleton"
import { clearSides, coverBeside, fillsScreen } from "@/apple-look/sheetFrame"
import { stripColumn } from "@/apple-look/stripColumn"
import { useBookCoverColor } from "@/apple-look/useBookCoverColor"
import { AudiobookCover } from "@/components/AudiobookCover"
import { Toolbar } from "@/components/Toolbar"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { PortalHost } from "@/components/ui/portal-context"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { useBookPlayerPage } from "@/lofi/bookPlayerPage"
import { useRecapOffer } from "@/lofi/useRecapOffer"
import { inkFor } from "@/modules/podcasts/playerSheet"
import {
  AUDIOBOOK_TOC_LOOKAHEAD_SECONDS,
  Storyteller,
  areLocatorsEqual,
  getAudiobookLocatorPosition,
} from "@/modules/readium"
import {
  type ReadiumLink,
  type StorytellerTrack,
} from "@/modules/readium/src/Readium.types"
import { playerPositionSeeked } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import { useGetBookBookmarksQuery, useGetBookQuery } from "@/store/localApi"
import {
  formatTime,
  getCurrentTrackDuration,
  getCurrentTrackIndex,
  getCurrentlyPlayingBookUuid,
  getCurrentlyPlayingFormat,
  getHumanFormattedRemainingTime,
  getIsAudioLoading,
  getPlaybackRate,
  getPosition,
  getTracks,
} from "@/store/selectors/bookshelfSelectors"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { PressableScale } from "@/podcasts/PressableScale"
import { type UUID } from "@/uuid"

const ACTIVE_AUDIO_BOOKMARK_WINDOW_SECONDS = 2

/** The air the cover keeps around itself, which the measured square gives back. */
const coverMargin = 16

function getTrackStartPositions(tracks: StorytellerTrack[]) {
  const positions: Record<string, number> = {}
  let startPosition = 0

  for (const track of tracks) {
    positions[track.relativeUri] = startPosition
    startPosition += track.duration
  }

  return positions
}

/**
 * The sheet has its own safe-area provider, as the podcast player's has (podcasts/player.tsx): on
 * an open iPhone Duo the window's strip of buttons is not beside the sheet's controls.
 */
export default function PlayerSheet() {
  return (
    <SafeAreaProvider>
      <PlayerScreen />
    </SafeAreaProvider>
  )
}

function PlayerScreen() {
  const { uuid, format = "readaloud" } = useLocalSearchParams() as {
    uuid: UUID
    format?: "readaloud" | "ebook" | "audiobook"
  }

  const {
    data: book,
    isLoading: isBookLoading,
    isUninitialized: isBookUninitialized,
  } = useGetBookQuery(uuid ? { uuid } : skipToken)
  const { data: bookmarks } = useGetBookBookmarksQuery(
    uuid ? { bookUuid: uuid } : skipToken,
  )
  const locator = book?.position?.locator

  // The wash behind the player: the cover's colour, dark enough for white words.
  const wash = useBookCoverColor(book)
  const shade = wash === null ? null : playerShade(wash)
  const washed = shade !== null
  const iconTone = washed ? "text-white" : "text-foreground"
  const mutedTone = washed ? "text-white/75" : "text-muted-foreground"
  const foreground = useCSSVariable("--color-foreground") as string
  const secondary = useCSSVariable("--color-secondary") as string
  const background = useCSSVariable("--color-background") as string
  const colors: ChipColors = shade
    ? { ink: inkFor(shade), rest: "rgba(255,255,255,0.14)", sheet: shade }
    : { ink: foreground, rest: secondary, sheet: background }

  const dispatch = useAppDispatch()
  const isLoading = useAppSelector(getIsAudioLoading)
  const playingUuid = useAppSelector(getCurrentlyPlayingBookUuid)
  const playingFormat = useAppSelector(getCurrentlyPlayingFormat)
  const ready = !isLoading && playingUuid === uuid && playingFormat === format
  const duration = useAppSelector(getCurrentTrackDuration)
  const position = useAppSelector(getPosition)
  const remainingTime = useAppSelector(getHumanFormattedRemainingTime)
  const rate = useAppSelector(getPlaybackRate)
  const panning = useRef(false)
  const [eagerProgress, setEagerProgress] = useState(position)

  const insets = useSafeAreaInsets()
  const railEdge = useVerticalBarEdgeIOS()
  const railWidth =
    railEdge === "leading"
      ? insets.left
      : railEdge === "trailing"
        ? insets.right
        : 0
  const rail = railEdge !== null && railWidth > 0
  // On a phone on its side the controls left the cover a few points, and on an open Duo 150: there
  // it stands beside them.
  const windowSize = useWindowDimensions()
  const beside = coverBeside(windowSize)
  const compact = fillsScreen(windowSize)

  const [coverRegion, setCoverRegion] = useState({ height: 0, width: 0 })
  const coverSize = Math.max(
    0,
    Math.min(coverRegion.height, coverRegion.width) - coverMargin * 2,
  )

  useLayoutEffect(() => {
    if (!panning.current) {
      setEagerProgress(position)
    }
  }, [position, locator])

  const progressTime = useMemo(() => {
    return formatTime(eagerProgress, rate)
  }, [eagerProgress, rate])

  const remainingProgressTime = useMemo(() => {
    return "-" + formatTime(duration - eagerProgress, rate)
  }, [eagerProgress, rate, duration])

  useEffect(() => {
    dispatch(
      bookshelfSlice.actions.playbackSpeedContextChanged({
        context: "listening",
      }),
    )
  }, [dispatch])

  useEffect(() => {
    dispatch(bookshelfSlice.actions.bookOpened({ bookUuid: uuid, format }))
  }, [dispatch, format, uuid])

  const tracks = useAppSelector(getTracks)
  const currentTrackIndex = useAppSelector(getCurrentTrackIndex)
  useRecapOffer(book, format, "audio", !isLoading && tracks.length > 0)
  useBookPlayerPage()

  const trackStartPositions = useMemo(() => {
    return getTrackStartPositions(tracks)
  }, [tracks])

  const audioBookmarkPositions = useMemo(() => {
    if (!bookmarks || format !== "audiobook") return []

    return bookmarks.flatMap((bookmark) => {
      const bookmarkTrackStart = trackStartPositions[bookmark.locator.href]
      if (bookmarkTrackStart === undefined) return []

      return [
        {
          audioPosition:
            bookmarkTrackStart + getAudiobookLocatorPosition(bookmark.locator),
          bookmark,
        },
      ]
    })
  }, [bookmarks, format, trackStartPositions])

  const activeBookmarks = useMemo(() => {
    if (!bookmarks) return []

    if (format === "audiobook") {
      const currentTrack = tracks[currentTrackIndex]
      if (!currentTrack) return []

      const currentTrackStart = trackStartPositions[currentTrack.relativeUri]
      if (currentTrackStart === undefined) return []

      const currentAudioPosition = currentTrackStart + position
      const minPosition =
        currentAudioPosition - ACTIVE_AUDIO_BOOKMARK_WINDOW_SECONDS
      const maxPosition =
        currentAudioPosition + ACTIVE_AUDIO_BOOKMARK_WINDOW_SECONDS

      const activeAudioBookmarks = []
      for (const bookmarkPosition of audioBookmarkPositions) {
        if (
          bookmarkPosition.audioPosition >= minPosition &&
          bookmarkPosition.audioPosition <= maxPosition
        ) {
          activeAudioBookmarks.push(bookmarkPosition.bookmark)
        }
      }

      return activeAudioBookmarks
    }

    return locator
      ? bookmarks.filter((bookmark) =>
          areLocatorsEqual(bookmark.locator, locator),
        )
      : []
  }, [
    bookmarks,
    audioBookmarkPositions,
    currentTrackIndex,
    format,
    locator,
    position,
    trackStartPositions,
    tracks,
  ])

  const fromTracks = tracks.map((track) => ({
    href: track.relativeUri + "#t=0",
    title: track.title,
  }))

  const listing =
    format === "audiobook"
      ? (book?.audiobook?.manifest?.toc ?? fromTracks)
      : (book?.readaloud?.audioManifest?.toc ?? fromTracks)

  const readingOrder =
    format === "audiobook"
      ? book?.audiobook?.manifest?.readingOrder
      : book?.readaloud?.audioManifest?.readingOrder

  const hrefToReadingOrderIndex = readingOrder?.reduce(
    (acc, link, index) => ({ ...acc, [link.href]: index }),
    {} as Record<string, number>,
  )

  const chapters = listing.flatMap((item) => [
    item,
    ...("children" in item ? (item.children ?? []) : []),
  ])

  const currentChapterIndex = chapters.findLastIndex((link) => {
    const [hrefWithoutFragment, fragment] = link.href.split("#t=")
    const readingOrderIndex = hrefToReadingOrderIndex?.[hrefWithoutFragment!]
    if (readingOrderIndex === undefined) return false
    return (
      readingOrderIndex <= currentTrackIndex &&
      parseFloat(fragment ?? "0.0") <=
        position + AUDIOBOOK_TOC_LOOKAHEAD_SECONDS
    )
  })

  const chapterTitle =
    currentChapterIndex >= 0 ? chapters[currentChapterIndex]?.title : undefined

  const singleTrack = tracks.length === 1

  const seekToChapter = (chapter: ReadiumLink) => {
    const [relativeUri, fragment] = chapter.href.split("#t=")
    const target = parseFloat(fragment ?? "0")
    setEagerProgress(target)
    dispatch(bookshelfSlice.actions.audioPositionChanged({ position: target }))
    Storyteller.seekTo(relativeUri!, target)
  }

  if (isBookLoading || isBookUninitialized) {
    return <PlayerSkeleton rail={rail} beside={beside} compact={compact} />
  }

  if (!book) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text>Book not found</Text>
        <Button
          accessibilityLabel="Go back"
          onPress={() => {
            if (router.canGoBack()) {
              router.back()
            } else {
              router.replace("/")
            }
          }}
        >
          <Text>Go back</Text>
        </Button>
      </View>
    )
  }

  const previous = () => {
    if (singleTrack && currentChapterIndex >= 0) {
      const current = chapters[currentChapterIndex]!
      const startPos = parseFloat(current.href.split("#t=")[1] ?? "0")
      if (position - startPos > 3) {
        seekToChapter(current)
      } else if (currentChapterIndex > 0) {
        seekToChapter(chapters[currentChapterIndex - 1]!)
      } else {
        seekToChapter(current)
      }
    } else {
      Storyteller.prev()
    }
  }

  const next = () => {
    if (
      singleTrack &&
      currentChapterIndex >= 0 &&
      currentChapterIndex < chapters.length - 1
    ) {
      seekToChapter(chapters[currentChapterIndex + 1]!)
    } else {
      Storyteller.next()
    }
  }

  // Until this book's audio is there, the store has the place of the one before, or none.
  const count = ready
    ? chapterCount(currentChapterIndex, chapters.length)
    : undefined
  const countWords = count && (
    <Text
      accessibilityLabel={count.toLowerCase()}
      className={cn("text-center text-xs font-bold tracking-wider", mutedTone)}
      numberOfLines={1}
      maxFontSizeMultiplier={1.2}
      adjustsFontSizeToFit
      minimumFontScale={0.8}
    >
      {count}
    </Text>
  )
  // In the Duo's strip there is no top row to hold the chapter's number.
  const countBelowStrip = rail && countWords && (
    <View className="px-6 pt-3">{countWords}</View>
  )
  const toolbar = (
    <Toolbar
      mode="audio"
      activeBookmarks={activeBookmarks}
      vertical={rail}
      onWash={washed}
    />
  )

  return (
    <View
      className={cn(
        "android:pt-safe relative h-full flex-1",
        !washed && "bg-background",
      )}
      style={shade ? { backgroundColor: shade } : undefined}
    >
      <StatusBar
        style={washed ? "light" : "auto"}
        verticalBarBehaviorIOS="automatic"
      />
      <PortalHost>
        <View
          className={cn(
            rail
              ? "absolute top-0 bottom-0 z-3 mr-1 flex-col items-center justify-end gap-3 pb-26"
              : "w-full flex-row items-center justify-between pt-3 pb-2",
          )}
          pointerEvents="box-none"
          style={{
            width: rail ? railWidth : undefined,
            ...(railEdge === "trailing" ? { right: 0 } : { left: 0 }),
            ...(rail
              ? stripColumn(windowSize, railEdge)
              : clearSides(insets, 16)),
          }}
        >
          <View className={rail ? "" : "w-24 flex-row"}>
            <PressableScale
              accessibilityLabel="Minimize player"
              accessibilityRole="button"
              onPress={() => {
                router.back()
              }}
            >
              <View
                className={cn(
                  "size-11 items-center justify-center rounded-full",
                  washed ? "bg-white/15" : "bg-secondary",
                )}
              >
                <Icon as={ChevronDown} size={24} className={iconTone} />
              </View>
            </PressableScale>
          </View>
          {rail ? (
            toolbar
          ) : (
            <>
              <View className="flex-1 px-1">{countWords}</View>
              <BookPlayerTopButtons
                activeBookmarks={activeBookmarks}
                washed={washed}
              />
            </>
          )}
        </View>

        <View
          className={cn("mb-4 flex-1", beside ? "flex-row" : "items-center")}
          style={clearSides(insets)}
        >
          {!beside && countBelowStrip}
          <View
            className={cn(
              "min-h-0 items-center justify-center pt-2",
              beside ? "w-[44%]" : "w-full grow",
            )}
            onLayout={({
              nativeEvent: {
                layout: { height, width },
              },
            }) => setCoverRegion({ height, width })}
          >
            <View
              className="shadow-xl shadow-black/30"
              style={{ height: coverSize, width: coverSize, borderRadius: 12 }}
            >
              <View
                className={cn(
                  "h-full w-full overflow-hidden border",
                  washed ? "border-white/10" : "border-foreground/10",
                )}
                style={{ borderRadius: 12 }}
              >
                <AudiobookCover book={book} />
              </View>
            </View>
          </View>
          <View
            className={cn(
              "items-center",
              beside ? "w-[56%] justify-center" : "w-full",
            )}
            // The buttons still act on the book before until this one's audio is there.
            pointerEvents={isLoading ? "none" : "auto"}
          >
            {beside && countBelowStrip}
            <BookPlayerTitle
              title={book.title}
              byline={bookByline(book.authors, book.narrators)}
              chapter={ready ? chapterTitle : undefined}
              compact={compact}
              washed={washed}
            />
            <BookPlayerScrubber
              washed={washed}
              ready={ready}
              duration={duration}
              progress={eagerProgress}
              gone={progressTime}
              left={remainingTime}
              rest={remainingProgressTime}
              onSeek={(newProgress) => {
                setEagerProgress(newProgress)
                dispatch(playerPositionSeeked({ progress: newProgress }))
              }}
              onPanStart={() => {
                panning.current = true
              }}
              onPanStop={() => {
                panning.current = false
              }}
            />
            <BookTransport
              wash={shade}
              className={rail ? "mt-3 pb-6" : compact ? "pb-2" : "mt-3 pb-3"}
              onPrevious={previous}
              onNext={next}
            />
            {!rail && <BookPlayerChips colors={colors} compact={compact} />}
          </View>
        </View>
      </PortalHost>
    </View>
  )
}
