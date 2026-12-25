// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { View } from "react-native"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { PANEL_FOOT, PanelFade } from "@/apple-look/player/PlayerPanel"
import { groundAt } from "@/apple-look/player/playerColors"
import { Text } from "@/components/ui/text"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { type TranscriptLine } from "@/modules/podcasts/transcriptFormats"
import { type TranscriptRoom } from "@/modules/podcasts/transcriptFrame"
import {
  lineAt,
  searchLines,
  stepMatch,
} from "@/modules/podcasts/transcriptLines"

import { PressableScale } from "./PressableScale"
import { TranscriptList, type TranscriptListHandle } from "./TranscriptList"
import { TranscriptSearchRow } from "./TranscriptSearchRow"
import { type Reading } from "./useReading"

/** How much of the words' upper end fades: under the edge of the glass, or under the buttons. */
const TOP_FADE = 24
/** The same under a panel's head or the search field: down to where the first line begins. */
const NEAR_FADE = 16
/** What the first line keeps free over itself there, besides its own room for a finger. */
const NEAR_PAD = 8

/**
 * The words with the spoken line about a third from the top. A tap on a line plays from there,
 * scrolling by hand stops the following until "Follow Along" is pressed, and the search field
 * finds words.
 */
export function TranscriptLines({
  lines,
  episode,
  partial,
  room,
  reading: { place, searching, search },
}: {
  lines: TranscriptLine[]
  episode: StoredEpisode
  /** The transcript is still being made: its percent (null when not known). */
  partial: { percent: number | null } | null
  room: TranscriptRoom
  reading: Reading
}) {
  const colors = usePlayerColors()
  const { height: glass } = useWindowFrame()
  const list = useRef<TranscriptListHandle>(null)
  const [query, setQuery] = useState(() => place.begin(lines).query)
  const [current, setCurrent] = useState(() => place.begin(lines).current)
  const [following, setFollowing] = useState(() => place.begin(lines).following)
  useEffect(
    () => place.keep({ query, current, following }),
    [place, query, current, following],
  )
  // The field or the Search button ended the search: the next one begins with nothing.
  const [searched, setSearched] = useState(searching)
  if (searched !== searching) {
    setSearched(searching)
    if (!searching) {
      setQuery("")
      setCurrent(null)
    }
  }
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

  const top = searching ? room.field.below : room.text.top
  const end = room.text.top + room.text.height
  const near = searching || room.fade === 0
  return (
    <>
      <View
        className="absolute"
        style={{ ...room.text, top, height: end - top }}
      >
        <TranscriptList
          // A list keeps the heights its rows had at another width, so a turn or a fold begins a
          // new one, at the line that stood there.
          key={Math.round(room.text.width)}
          ref={list}
          lines={lines}
          width={room.text.width}
          height={end - top}
          padTop={searching ? NEAR_PAD : room.padTop}
          padBottom={(room.fade || PANEL_FOOT) + 40}
          playing={playing}
          following={following}
          query={query}
          matches={matches}
          current={current}
          getTop={place.top}
          onTop={(index) => place.keep({ top: index })}
          partial={partial}
          onLine={playFrom}
          onDrag={stopFollowing}
        />
        <PanelFade
          edge="top"
          height={near ? NEAR_FADE : TOP_FADE}
          color={groundAt(colors, (room.over + top) / glass)}
        />
        {room.fade > 0 ? (
          <PanelFade height={room.fade} color={groundAt(colors, end / glass)} />
        ) : null}
        {!following && !searching && playing >= 0 ? (
          <View
            pointerEvents="box-none"
            className="absolute inset-x-0 items-center"
            // Over the panel's own fade, which lies on whatever is in the panel.
            style={{ bottom: room.fade > 0 ? 16 : PANEL_FOOT }}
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
          place={room.field}
          ends={room.overSearch}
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
          onEnd={() => search(false)}
        />
      ) : null}
    </>
  )
}
