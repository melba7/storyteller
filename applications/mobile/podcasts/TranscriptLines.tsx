// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { useCallback, useMemo, useRef, useState } from "react"
import { View } from "react-native"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { PanelFade } from "@/apple-look/player/PlayerPanel"
import { groundAt } from "@/apple-look/player/playerColors"
import { Text } from "@/components/ui/text"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { type TranscriptLine } from "@/modules/podcasts/transcriptFormats"
import { type TranscriptFrame } from "@/modules/podcasts/transcriptFrame"
import {
  lineAt,
  searchLines,
  stepMatch,
} from "@/modules/podcasts/transcriptLines"

import { PressableScale } from "./PressableScale"
import { TranscriptList, type TranscriptListHandle } from "./TranscriptList"
import { TranscriptSearchRow } from "./TranscriptSearchRow"

/** How much of the words' upper end fades: under the edge of the glass, or under the buttons. */
const TOP_FADE = 24

/**
 * The words with the spoken line about a third from the top. A tap on a line plays from there,
 * scrolling by hand stops the following until "Follow Along" is pressed, and the search field
 * finds words.
 */
export function TranscriptLines({
  lines,
  episode,
  partial,
  frame,
  find,
  searching,
  onSearchEnd,
}: {
  lines: TranscriptLine[]
  episode: StoredEpisode
  /** The transcript is still being made: its percent (null when not known). */
  partial: { percent: number | null } | null
  frame: TranscriptFrame
  find: string
  searching: boolean
  onSearchEnd: () => void
}) {
  const colors = usePlayerColors()
  const { height: glass } = useWindowFrame()
  const list = useRef<TranscriptListHandle>(null)
  const [query, setQuery] = useState(find)
  const [current, setCurrent] = useState(
    () => searchLines(lines, find)[0] ?? null,
  )
  const [following, setFollowing] = useState(current === null)
  // The field or the Search button ended the search: the next one begins with nothing.
  const [searched, setSearched] = useState(searching)
  if (searched !== searching) {
    setSearched(searching)
    if (!searching) {
      setQuery("")
      setCurrent(null)
    }
  }
  const topLine = useRef(current ?? 0)
  const matches = useMemo(() => searchLines(lines, query), [lines, query])
  // Only while this episode is the one loaded does the playing position mean anything here. Only
  // the line is read, so the list draws again when the line changes, not on every tick.
  const playing = usePlayerValue((v) =>
    v.episode?.id === episode.id ? lineAt(lines, v.position) : -1,
  )

  const show = useCallback((match: number | null) => {
    setCurrent(match)
    if (match === null) return
    setFollowing(false)
    list.current?.show(match)
  }, [])
  const stopFollowing = useCallback(() => setFollowing(false), [])
  // The player is read at the moment of the tap, so the lines need not redraw as it moves.
  const playFrom = useCallback(
    // Plays from this line: a loaded episode seeks, one only remembered loads there.
    (line: TranscriptLine) =>
      player.playFrom(episode, player.getView().show, line.start),
    [episode],
  )

  const top = searching ? frame.field.below : frame.text.top
  const end = frame.text.top + frame.text.height
  return (
    <>
      <View
        className="absolute"
        style={{ ...frame.text, top, height: end - top }}
      >
        <TranscriptList
          // A list keeps the heights its rows had at another width, so a turn or a fold begins a
          // new one, at the line that stood there.
          key={Math.round(frame.text.width)}
          ref={list}
          lines={lines}
          width={frame.text.width}
          height={end - top}
          padTop={searching ? 8 : frame.padTop}
          padBottom={frame.fade + 40}
          playing={playing}
          following={following}
          query={query}
          matches={matches}
          current={current}
          getTop={() => topLine.current}
          onTop={(index) => {
            topLine.current = index
          }}
          partial={partial}
          onLine={playFrom}
          onDrag={stopFollowing}
        />
        <PanelFade
          edge="top"
          height={searching ? 8 : TOP_FADE}
          color={groundAt(colors, top / glass)}
        />
        <PanelFade height={frame.fade} color={groundAt(colors, end / glass)} />
        {!following && !searching && playing >= 0 ? (
          <View
            pointerEvents="box-none"
            className="absolute inset-x-0 items-center"
            style={{ bottom: 16 }}
          >
            <PressableScale
              size="button"
              accessibilityRole="button"
              accessibilityLabel="Follow along"
              onPress={() => setFollowing(true)}
            >
              <View
                className="h-12 justify-center rounded-full px-5"
                style={{ backgroundColor: colors.ink }}
              >
                <Text
                  variant="rowTitle"
                  style={{ color: colors.bottom }}
                  maxFontSizeMultiplier={1.4}
                >
                  Follow Along
                </Text>
              </View>
            </PressableScale>
          </View>
        ) : null}
      </View>
      {searching ? (
        <TranscriptSearchRow
          place={frame.field}
          ends={frame.overSearch}
          query={query}
          onQuery={(words) => {
            setQuery(words)
            // A new search starts at its first match. Lines that arrive while the episode is
            // transcribed move neither the view nor the chosen match.
            show(searchLines(lines, words)[0] ?? null)
          }}
          matches={matches}
          current={current}
          onStep={(direction) => show(stepMatch(matches, current, direction))}
          onEnd={onSearchEnd}
        />
      ) : null}
    </>
  )
}
