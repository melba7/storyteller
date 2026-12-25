// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { MessageSquareOff } from "lucide-react-native"
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { FlatList, ScrollView, View } from "react-native"

import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { PanelFade } from "@/apple-look/player/PlayerPanel"
import { groundAt } from "@/apple-look/player/playerColors"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { Text } from "@/components/ui/text"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { partialFooter } from "@/modules/podcasts/transcriptChoice"
import { type TranscriptLine } from "@/modules/podcasts/transcriptFormats"
import {
  lineAt,
  searchLines,
  speakerChanges,
  stepMatch,
} from "@/modules/podcasts/transcriptLines"

import { EmptyState } from "./EmptyState"
import { PressableScale } from "./PressableScale"
import { TranscriptRow } from "./TranscriptRow"
import { TranscriptSearchRow } from "./TranscriptSearchRow"
import { useSheet } from "./playerSheetContext"
import { useTranscriptLines } from "./useTranscriptLines"

/** Where the playing line sits when the list follows along: about a third from the top. */
const FOLLOW_POSITION = 0.33
/** The lines drawn while the transcript loads. */
const LINE_WIDTHS = ["92%", "78%", "85%", "64%", "88%", "52%"] as const

interface Props {
  episode: StoredEpisode
  /**
   * Drawn at the left of the top row, beside the search field (the page's Close button). It is
   * there while the transcript loads, and when there is none, so the page can always be left.
   */
  leading?: ReactNode
  /** The match counter and arrows go on a second line under the search field (a narrow page). */
  searchOnTwoLines?: boolean
  /** How far down the page the lines end, 0 to 1 (the bar with the buttons is below them). */
  endsAt: number
}

/**
 * The transcript, full height of the page's reading column: the line playing is highlighted
 * and kept about a third from the top, a tap on a line plays from there, scrolling by hand
 * stops the following until "Follow along" is pressed, and a search field finds words. The
 * page gives it the column's width, so it adds no side space of its own.
 */
export function TranscriptView({
  episode,
  leading,
  searchOnTwoLines = false,
  endsAt,
}: Props) {
  const sheet = useSheet()
  const state = useTranscriptLines(episode)
  if (state.status === "done" && state.lines !== null) {
    return (
      <Lines
        lines={state.lines}
        episode={episode}
        partial={state.partial ?? null}
        leading={leading}
        searchOnTwoLines={searchOnTwoLines}
        endsAt={endsAt}
      />
    )
  }
  return (
    <View className="flex-1">
      {leading ? <View className="pb-2">{leading}</View> : null}
      {state.status === "loading" ? (
        <SkeletonGroup className="gap-5 px-2 pt-3">
          {LINE_WIDTHS.map((line) => (
            <Skeleton
              key={line}
              width={line}
              height={20}
              // A tint of the sheet's ink: the theme's block can't be seen on every cover colour.
              className={
                sheet.ink === "#ffffff" ? "bg-white/15" : "bg-black/10"
              }
            />
          ))}
        </SkeletonGroup>
      ) : (
        <ScrollView contentContainerClassName="grow justify-center">
          <EmptyState
            icon={MessageSquareOff}
            title="No transcript"
            {...(state.lines === null ? { body: state.reason } : {})}
            // Only the feed's file can be asked for again: the phone's own comes by itself.
            {...(episode.transcriptUrl
              ? { action: { label: "Try Again", onPress: state.retry } }
              : {})}
            colors={sheet}
          />
        </ScrollView>
      )}
    </View>
  )
}

function Lines({
  lines,
  episode,
  partial,
  leading,
  searchOnTwoLines,
  endsAt,
}: {
  lines: TranscriptLine[]
  episode: StoredEpisode
  /** The transcript is still being made: its percent (null when not known). */
  partial: { percent: number | null } | null
  leading?: ReactNode
  searchOnTwoLines: boolean
  endsAt: number
}) {
  const sheet = useSheet()
  const colors = usePlayerColors()
  // The "Follow along" button sits at the bottom, and the last line scrolls clear of it.
  const bottomGap = 12
  const listRef = useRef<FlatList<TranscriptLine>>(null)
  const [following, setFollowing] = useState(true)
  const [query, setQuery] = useState("")
  const [current, setCurrent] = useState<number | null>(null)
  // The list's own size: a turn or an unfold changes it, and the playing line is shown again.
  const [listSize, setListSize] = useState({ width: 0, height: 0 })
  const matches = useMemo(() => searchLines(lines, query), [lines, query])
  const matchSet = useMemo(() => new Set(matches), [matches])
  // Only while this episode is the one loaded does the playing position mean anything here.
  const playingHere = usePlayerValue((v) => v.episode?.id === episode.id)
  // Only the playing line is read, so the list draws again when the line changes, not on every tick.
  const playing = usePlayerValue((v) =>
    v.episode?.id === episode.id ? lineAt(lines, v.position) : -1,
  )

  // The line last asked for (and how), so a retry goes to where the list should be now.
  const wanted = useRef({ index: -1, animated: true })
  const scrollTo = useCallback((index: number, animated = true) => {
    wanted.current = { index, animated }
    listRef.current?.scrollToIndex({
      index,
      viewPosition: FOLLOW_POSITION,
      animated,
    })
  }, [])

  // The playing line is followed with a scroll you can watch. After a turn or an unfold (a new
  // list size) it is put back at once, because the list is still changing size and an animated
  // scroll would chase it.
  const lastSize = useRef(listSize)
  useEffect(() => {
    const resized = lastSize.current !== listSize
    lastSize.current = listSize
    if (following && playing >= 0) scrollTo(playing, !resized)
  }, [following, playing, scrollTo, listSize])

  // A new search starts at its first match, and looking at a match stops the following.
  // New lines arriving while it is transcribed do not move the view or the chosen match.
  const searched = useRef(query)
  useEffect(() => {
    if (searched.current === query) return
    searched.current = query
    const first = matches[0] ?? null
    setCurrent(first)
    if (first !== null) {
      setFollowing(false)
      scrollTo(first)
    }
  }, [matches, query, scrollTo])

  function step(direction: 1 | -1) {
    const next = stepMatch(matches, current, direction)
    if (next === null) return
    setCurrent(next)
    setFollowing(false)
    scrollTo(next)
  }

  // The player is read at the moment of the tap, so the lines need not redraw as it moves.
  const playFrom = useCallback(
    async (line: TranscriptLine) => {
      // Plays from this line: a loaded episode seeks, one only remembered loads there.
      await player.playFrom(episode, player.getView().show, line.start)
    },
    [episode],
  )

  const extraData = useMemo(
    () => [playing, current, matchSet],
    [playing, current, matchSet],
  )
  const renderItem = useCallback(
    ({ item, index }: { item: TranscriptLine; index: number }) => (
      <TranscriptRow
        line={item}
        showSpeaker={speakerChanges(lines, index)}
        active={index === playing}
        matched={matchSet.has(index)}
        focused={index === current && matchSet.has(index)}
        onPress={playFrom}
      />
    ),
    [lines, playing, matchSet, current, playFrom],
  )

  function followAlong() {
    setFollowing(true)
    if (playing >= 0) scrollTo(playing)
  }

  return (
    <View className="flex-1">
      <TranscriptSearchRow
        leading={leading}
        query={query}
        onQuery={setQuery}
        matches={matches}
        current={current}
        onStep={step}
        twoLines={searchOnTwoLines}
      />

      <FlatList
        ref={listRef}
        data={lines}
        extraData={extraData}
        keyExtractor={keyOf}
        windowSize={7}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout
          setListSize((size) =>
            size.width === width && size.height === height
              ? size
              : { width, height },
          )
        }}
        contentContainerStyle={{ paddingBottom: bottomGap + 56 }}
        // With the search's keyboard up, a tap on a line plays from it and a drag puts it away.
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListFooterComponent={
          partial ? (
            <Text
              className="px-2 pt-4 text-center text-sm"
              style={{ color: sheet.muted }}
              accessibilityLiveRegion="polite"
            >
              {partialFooter(partial.percent)}
            </Text>
          ) : undefined
        }
        onScrollBeginDrag={() => setFollowing(false)}
        onScrollToIndexFailed={(info) => {
          // The row is not drawn yet: go near it, then try again.
          listRef.current?.scrollToOffset({
            offset: info.averageItemLength * info.index,
            animated: false,
          })
          setTimeout(
            () => scrollTo(wanted.current.index, wanted.current.animated),
            50,
          )
        }}
        renderItem={renderItem}
      />
      <PanelFade height={24} color={groundAt(colors, endsAt)} />

      <View
        className="absolute inset-x-0 bottom-0 flex-row items-center justify-between"
        style={{ paddingBottom: bottomGap }}
      >
        {!following && playingHere ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Follow along"
            onPress={followAlong}
          >
            <View
              className="rounded-full px-4 py-2"
              style={{ backgroundColor: sheet.ink }}
            >
              <Text className="font-semibold" style={{ color: sheet.top }}>
                Follow along
              </Text>
            </View>
          </PressableScale>
        ) : (
          <View />
        )}
      </View>
    </View>
  )
}

const keyOf = (_: TranscriptLine, index: number) => String(index)
