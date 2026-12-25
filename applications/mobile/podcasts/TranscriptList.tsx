// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { LegendList, type LegendListRef } from "@legendapp/list/react-native"
import {
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react"
import { useReducedMotion } from "react-native-reanimated"

import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { Text } from "@/components/ui/text"
import { partialFooter } from "@/modules/podcasts/transcriptChoice"
import { type TranscriptLine } from "@/modules/podcasts/transcriptFormats"
import { speakerChanges } from "@/modules/podcasts/transcriptLines"

import { TranscriptRow } from "./TranscriptRow"

/** Where the spoken line stands while the list follows: about a third from the top. */
const FOLLOW_AT = 0.33
/** Below the fade at the top edge. */
const UNDER_FADE = 28

export interface TranscriptListHandle {
  /** Brings a line into view, a third from the top. */
  show: (index: number) => void
}

/** The lines at one width. */
export function TranscriptList({
  ref,
  lines,
  width,
  height,
  padTop,
  padBottom,
  playing,
  following,
  query,
  matches,
  current,
  getTop,
  onTop,
  partial,
  onLine,
  onDrag,
}: {
  ref: Ref<TranscriptListHandle>
  lines: TranscriptLine[]
  width: number
  height: number
  padTop: number
  padBottom: number
  /** The spoken line, or -1. */
  playing: number
  following: boolean
  /** The words that are looked for, the lines that have them, and the one looked at. */
  query: string
  matches: readonly number[]
  current: number | null
  /** The line at the top: the next list begins there when this one is given up for its width. */
  getTop: () => number
  onTop: (index: number) => void
  partial: { percent: number | null } | null
  onLine: (line: TranscriptLine) => Promise<void>
  onDrag: () => void
}) {
  const colors = usePlayerColors()
  const reduceMotion = useReducedMotion()
  const list = useRef<LegendListRef>(null)
  const [first] = useState(() =>
    following && playing >= 0
      ? { index: playing, viewPosition: FOLLOW_AT }
      : {
          index: Math.min(getTop(), lines.length - 1),
          viewPosition: 0,
          viewOffset: UNDER_FADE,
        },
  )

  const scrollTo = useCallback(
    (index: number, animated: boolean) => {
      void list.current?.scrollToIndex({
        index,
        viewPosition: FOLLOW_AT,
        animated: animated && !reduceMotion,
      })
    },
    [reduceMotion],
  )
  useImperativeHandle(
    ref,
    () => ({
      show: (index) => {
        // A line far away is there at once: the way to it says nothing.
        const { startBuffered = 0, endBuffered = 0 } =
          list.current?.getState() ?? {}
        scrollTo(index, index >= startBuffered && index <= endBuffered)
      },
    }),
    [scrollTo],
  )

  // The spoken line is followed with a scroll one can watch, and after a change of height, for
  // instance a phone that is half folded, it is back at once. The list began at it.
  const at = useRef({ playing, height, following })
  useEffect(() => {
    const before = at.current
    at.current = { playing, height, following }
    if (
      before.playing === playing &&
      before.height === height &&
      before.following === following
    ) {
      return
    }
    if (following && playing >= 0) scrollTo(playing, before.height === height)
  }, [playing, height, following, scrollTo])

  const found = useMemo(() => new Set(matches), [matches])
  const extraData = useMemo(
    () => ({ playing, current, found, query }),
    [playing, current, found, query],
  )

  return (
    <LegendList
      ref={list}
      data={lines}
      extraData={extraData}
      keyExtractor={keyOf}
      renderItem={({ item, index }) => (
        <TranscriptRow
          line={item}
          showSpeaker={speakerChanges(lines, index)}
          // While one looks for words, those are what is lit.
          active={index === playing && found.size === 0}
          find={found.has(index) ? query : ""}
          focused={index === current}
          onPress={onLine}
        />
      )}
      recycleItems
      initialScrollIndex={first}
      // About a sentence, until the rows are measured: 80 letters of 9 points, in lines of 27, with
      // half a line that stays empty and the space between two rows.
      estimatedItemSize={Math.round(19500 / width) + 31}
      drawDistance={height}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingTop: padTop, paddingBottom: padBottom }}
      showsVerticalScrollIndicator={false}
      // With the search's keyboard up, a tap on a line plays from it and a drag puts it away.
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onScrollBeginDrag={onDrag}
      onScroll={() => {
        const state = list.current?.getState()
        if (state) onTop(state.start)
      }}
      ListFooterComponent={
        partial ? (
          <Text
            variant="caption"
            className="pt-4"
            style={{ color: colors.tint }}
            accessibilityLiveRegion="polite"
          >
            {partialFooter(partial.percent)}
          </Text>
        ) : null
      }
    />
  )
}

const keyOf = (_: TranscriptLine, index: number) => String(index)
