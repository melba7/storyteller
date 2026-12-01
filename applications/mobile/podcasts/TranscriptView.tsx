// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { ChevronDown, ChevronUp, Search, X } from "lucide-react-native"
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  TextInput,
  View,
} from "react-native"

import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { partialFooter } from "@/modules/podcasts/transcriptChoice"
import { type TranscriptLine } from "@/modules/podcasts/transcriptFormats"
import {
  lineAt,
  lineTimeLabel,
  searchLines,
  speakerChanges,
  stepMatch,
} from "@/modules/podcasts/transcriptLines"

import { useSheet } from "./playerSheetContext"
import { useTranscriptLines } from "./useTranscriptLines"

/** Where the playing line sits when the list follows along: about a third from the top. */
const FOLLOW_POSITION = 0.33

interface Props {
  episode: StoredEpisode
}

/**
 * The transcript, full height under the player's top bar: the line playing is highlighted
 * and kept about a third from the top, a tap on a line plays from there, scrolling by hand
 * stops the following until "Follow along" is pressed, and a search field finds words.
 */
export function TranscriptView({ episode }: Props) {
  const sheet = useSheet()
  const state = useTranscriptLines(episode)
  if (state.status === "loading") {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator
          color={sheet.ink}
          accessibilityLabel="Loading the transcript"
        />
      </View>
    )
  }
  if (state.lines === null) {
    return (
      <View className="flex-1 items-center justify-center px-8">
        <Text
          className="text-center text-base"
          style={{ color: sheet.tint }}
          accessibilityRole="alert"
        >
          {state.reason}
        </Text>
      </View>
    )
  }
  return (
    <Lines
      lines={state.lines}
      episode={episode}
      partial={state.partial ?? null}
    />
  )
}

function Lines({
  lines,
  episode,
  partial,
}: {
  lines: TranscriptLine[]
  episode: StoredEpisode
  /** The transcript is still being made: its percent (null when not known). */
  partial: { percent: number | null } | null
}) {
  const sheet = useSheet()
  // The "Follow along" button sits at the bottom, and the last line scrolls clear of it.
  const bottomGap = 12
  const listRef = useRef<FlatList<TranscriptLine>>(null)
  const [following, setFollowing] = useState(true)
  const [query, setQuery] = useState("")
  const [current, setCurrent] = useState<number | null>(null)
  const matches = useMemo(() => searchLines(lines, query), [lines, query])
  const matchSet = useMemo(() => new Set(matches), [matches])
  // Only while this episode is the one loaded does the playing position mean anything here.
  const playingHere = usePlayerValue((v) => v.episode?.id === episode.id)
  // Only the playing line is read, so the list draws again when the line changes, not on every tick.
  const playing = usePlayerValue((v) =>
    v.episode?.id === episode.id ? lineAt(lines, v.position) : -1,
  )

  // The line last asked for, so a retry goes to where the list should be now.
  const wanted = useRef(-1)
  const scrollTo = useCallback((index: number) => {
    wanted.current = index
    listRef.current?.scrollToIndex({
      index,
      viewPosition: FOLLOW_POSITION,
      animated: true,
    })
  }, [])

  useEffect(() => {
    if (following && playing >= 0) scrollTo(playing)
  }, [following, playing, scrollTo])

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
      const view = player.getView()
      if (!view.episode || view.episode.id !== episode.id || !view.loaded) {
        await player.playEpisode(episode, view.show)
        await player.seekTo(line.start)
        return
      }
      await player.seekTo(line.start)
      await player.play()
    },
    [episode],
  )

  const extraData = useMemo(
    () => [playing, current, matchSet],
    [playing, current, matchSet],
  )
  const renderItem = useCallback(
    ({ item, index }: { item: TranscriptLine; index: number }) => (
      <Row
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
      <View className="flex-row items-center gap-2 px-4 pb-2">
        <View
          className="flex-1 flex-row items-center gap-2 rounded-full px-3"
          style={{ backgroundColor: sheet.rest }}
        >
          <Icon as={Search} size={16} color={sheet.muted} />
          <TextInput
            className="min-h-10 flex-1 text-base"
            style={{ color: sheet.ink }}
            placeholder="Search the transcript"
            placeholderTextColor={sheet.muted}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel="Search the transcript"
          />
          {query !== "" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear the search"
              onPress={() => setQuery("")}
              hitSlop={8}
            >
              <Icon as={X} size={16} color={sheet.muted} />
            </Pressable>
          ) : null}
        </View>
        {query.trim() !== "" ? (
          <>
            <Text
              className="min-w-12 text-center text-sm"
              style={{ color: sheet.muted }}
              accessibilityLiveRegion="polite"
            >
              {matches.length === 0
                ? "None"
                : `${Math.max(0, matches.indexOf(current ?? -1)) + 1} of ${matches.length}`}
            </Text>
            <Pressable
              className="size-10 items-center justify-center active:opacity-60"
              accessibilityRole="button"
              accessibilityLabel="Previous match"
              disabled={matches.length === 0}
              onPress={() => step(-1)}
            >
              <Icon as={ChevronUp} size={24} color={sheet.ink} />
            </Pressable>
            <Pressable
              className="size-10 items-center justify-center active:opacity-60"
              accessibilityRole="button"
              accessibilityLabel="Next match"
              disabled={matches.length === 0}
              onPress={() => step(1)}
            >
              <Icon as={ChevronDown} size={24} color={sheet.ink} />
            </Pressable>
          </>
        ) : null}
      </View>

      <FlatList
        ref={listRef}
        data={lines}
        extraData={extraData}
        keyExtractor={keyOf}
        windowSize={7}
        contentContainerClassName="px-safe-or-4"
        contentContainerStyle={{ paddingBottom: bottomGap + 56 }}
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
          setTimeout(() => scrollTo(wanted.current), 50)
        }}
        renderItem={renderItem}
      />

      <View
        className="absolute inset-x-0 bottom-0 flex-row items-center justify-between px-4"
        style={{ paddingBottom: bottomGap }}
      >
        {!following && playingHere ? (
          <Pressable
            className="rounded-full px-4 py-2 active:opacity-80"
            style={{ backgroundColor: sheet.ink }}
            accessibilityRole="button"
            accessibilityLabel="Follow along"
            onPress={followAlong}
          >
            <Text className="font-semibold" style={{ color: sheet.top }}>
              Follow along
            </Text>
          </Pressable>
        ) : (
          <View />
        )}
      </View>
    </View>
  )
}

const keyOf = (_: TranscriptLine, index: number) => String(index)

const Row = memo(function Row({
  line,
  showSpeaker,
  active,
  matched,
  focused,
  onPress,
}: {
  line: TranscriptLine
  showSpeaker: boolean
  active: boolean
  matched: boolean
  focused: boolean
  onPress: (line: TranscriptLine) => void | Promise<void>
}) {
  const sheet = useSheet()
  return (
    <View>
      {showSpeaker ? (
        <Text
          className="pt-4 pb-1 text-sm font-semibold"
          style={{ color: sheet.muted }}
        >
          {line.speaker}
        </Text>
      ) : null}
      <Pressable
        className={`rounded-lg px-2 py-2 active:opacity-70 ${
          focused ? "bg-yellow-300/40" : matched ? "bg-yellow-300/20" : ""
        }`}
        accessibilityRole="button"
        accessibilityLabel={`${lineTimeLabel(line.start)}. ${line.text}`}
        accessibilityHint="Plays from here"
        accessibilityState={{ selected: active }}
        onPress={() => void onPress(line)}
      >
        <Text
          className={`text-lg leading-7 ${active ? "font-semibold" : ""}`}
          style={{ color: active ? sheet.ink : sheet.muted }}
        >
          {line.text}
        </Text>
      </Pressable>
    </View>
  )
})
