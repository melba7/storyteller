// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useMemo } from "react"
import { View } from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated"

import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { type AdMark, adMarks, adRows } from "@/modules/podcasts/ads"
import type { PodcastChapter } from "@/modules/podcasts/index"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import { nativeIdFor } from "@/modules/podcasts/playback"
import { PLAYER_WORDS_MAX_SCALE } from "@/modules/podcasts/playerFrame"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { dateWords } from "@/modules/podcasts/playerSheet"

import { ChapterTitle } from "./ChapterBar"
import { PlayerMenu } from "./PlayerMenu"
import { PlayerNoteSlot } from "./PlayerNoteSlot"
import { type PlayerPanel } from "./PlayerPages"
import { PlayerTransport } from "./PlayerTransport"
import { PlayerVolume } from "./PlayerVolume"
import { SeekBar } from "./SeekBar"
import { useSheet } from "./playerSheetContext"
import { useEffectiveAdSettings } from "./useAdSettings"
import { useAdsFile } from "./useAds"

/**
 * Everything under the artwork: the date, the title (up to two lines) with its "..."
 * menu and the show (all three gone while a panel's header says them), the scrubber with the chapter between its times, the transport row and the
 * volume slider.
 */
export function PlayerNowPlaying({
  episode,
  show,
  chapters,
  onPanel,
  onShow,
  left,
  right,
  low = false,
  tight = false,
  titleBlock = "shown",
  progress,
}: {
  episode: StoredEpisode
  show: Show | null
  chapters: readonly PodcastChapter[]
  onPanel: (panel: PlayerPanel) => void
  /** Go to the show and close the player. */
  onShow: () => void
  /** The space left and right of the controls, clear of the safe-area insets. */
  left: number
  right: number
  /**
   * A phone on its side: closer lines, a one-line title, no date, a slot that can collapse, and the
   * volume is left to the screen.
   */
  low?: boolean
  /** A panel with little room: a slot that can collapse, without the quiet ad line. */
  tight?: boolean
  /**
   * The date, title and show. "gone" while a panel's header says them; "hidden" beside the
   * panel, where they keep their room so the controls don't move.
   */
  titleBlock?: "shown" | "hidden" | "gone"
  /** The title comes back as the panel closes (see `usePanelMorph`). */
  progress: SharedValue<number>
}) {
  const sheet = useSheet()
  const duration = usePlayerValue((v) => v.duration)
  const error = usePlayerValue((v) => v.error)
  const notice = usePlayerValue((v) => v.notice)
  // Ads are kept under the native id, which differs from the episode's after a preview follows.
  const adsId = usePlayerValue((v) => nativeIdFor(v, episode.id))
  const adsFile = useAdsFile(adsId)
  const settings = useEffectiveAdSettings(show)
  const { skipAds, skipOwnPlugs, skipPromos, skipCredits } = settings
  // The ad marks are worked out again only when the ads, the switches or the length change.
  const marks = useMemo(
    () =>
      adsFile
        ? adMarks(
            adRows(adsFile, { skipAds, skipOwnPlugs, skipPromos, skipCredits }),
            duration,
          )
        : [],
    [adsFile, skipAds, skipOwnPlugs, skipPromos, skipCredits, duration],
  )
  const date = dateWords(episode.publishedAt)
  const fade = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - 2 * progress.get()),
  }))

  return (
    <View
      className={cn("w-full", low ? "gap-1" : "gap-3 pt-3")}
      style={{ paddingLeft: left, paddingRight: right }}
    >
      {titleBlock === "gone" ? null : (
        <Animated.View
          style={fade}
          pointerEvents={titleBlock === "hidden" ? "none" : "auto"}
          accessibilityElementsHidden={titleBlock === "hidden"}
          importantForAccessibility={
            titleBlock === "hidden" ? "no-hide-descendants" : "auto"
          }
        >
          {date === "" || low ? null : (
            <Text
              className="text-base font-medium"
              style={{ color: sheet.tint }}
              numberOfLines={1}
              maxFontSizeMultiplier={PLAYER_WORDS_MAX_SCALE}
            >
              {date}
            </Text>
          )}
          <View className="flex-row items-center">
            <View className="flex-1">
              <Text
                className="text-xl font-bold"
                style={{ color: sheet.ink }}
                numberOfLines={low ? 1 : 2}
                maxFontSizeMultiplier={PLAYER_WORDS_MAX_SCALE}
                accessibilityRole="header"
              >
                {episode.title}
              </Text>
            </View>
            <PlayerMenu onPanel={onPanel} />
          </View>
          {show ? (
            <Text
              className="text-xl active:opacity-60"
              style={{ color: sheet.tint }}
              numberOfLines={1}
              maxFontSizeMultiplier={PLAYER_WORDS_MAX_SCALE}
              accessibilityRole="button"
              accessibilityLabel={`Go to the show ${show.title}`}
              onPress={onShow}
            >
              {show.title}
            </Text>
          ) : null}
        </Animated.View>
      )}

      {error ? (
        <Text
          className="text-center text-sm font-semibold"
          style={{ color: sheet.ink }}
          accessibilityRole="alert"
        >
          {error}
        </Text>
      ) : null}

      <View>
        <PlaybackBar
          duration={duration}
          marks={marks}
          chapters={chapters}
          onPanel={onPanel}
        />
      </View>
      <PlayerNoteSlot
        episode={episode}
        show={show}
        notice={notice}
        compact={low || tight}
        quietLine={!tight}
      />

      <Transport low={low} />

      {low ? null : <PlayerVolume />}
    </View>
  )
}

/** The seek bar and the chapter title: the only parts of the player that follow the position. */
function PlaybackBar({
  duration,
  marks,
  chapters,
  onPanel,
}: {
  duration: number | null
  marks: readonly AdMark[]
  chapters: readonly PodcastChapter[]
  onPanel: (panel: PlayerPanel) => void
}) {
  const position = usePlayerValue((v) => v.position)
  const speed = usePlayerValue((v) => v.rate)
  return (
    <SeekBar
      position={position}
      duration={duration}
      speed={speed}
      onSeek={(seconds) => void player.seekTo(seconds)}
      marks={marks}
      center={
        <ChapterTitle
          chapters={chapters}
          position={position}
          onOpen={() => onPanel("chapters")}
        />
      }
    />
  )
}

/** The transport row, drawn again only when play or buffering changes. */
function Transport({ low }: { low: boolean }) {
  const isPlaying = usePlayerValue((v) => v.isPlaying)
  const isBuffering = usePlayerValue((v) => v.isBuffering)
  // The row reads these two; the rest of the state is taken as it is now.
  const view = useMemo(
    () => ({ ...player.getView(), isPlaying, isBuffering }),
    [isPlaying, isBuffering],
  )
  return <PlayerTransport view={view} low={low} />
}
