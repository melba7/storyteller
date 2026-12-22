// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Volume1, Volume2 } from "lucide-react-native"
import { useMemo } from "react"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { type AdMark, adMarks, adRows } from "@/modules/podcasts/ads"
import type { PodcastChapter } from "@/modules/podcasts/index"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import { nativeIdFor } from "@/modules/podcasts/playback"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { dateWords, isLightSheet } from "@/modules/podcasts/playerSheet"
import { VolumeView } from "@/modules/podcasts/volumeView"

import { ChapterTitle } from "./ChapterBar"
import { PlayerMenu } from "./PlayerMenu"
import { PlayerNoteSlot } from "./PlayerNoteSlot"
import { type PlayerPanel } from "./PlayerPages"
import { PlayerTransport } from "./PlayerTransport"
import { SFIcon } from "./SFIcon"
import { SeekBar } from "./SeekBar"
import { useSheet } from "./playerSheetContext"
import { useEffectiveAdSettings } from "./useAdSettings"
import { useAdsFile } from "./useAds"

/**
 * Everything under the artwork: the date, the title (up to two lines) with its "..."
 * menu, the show, the scrubber with the chapter between its times, the transport row and the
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
  compact = false,
  tight = false,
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
  /** The side-by-side layout, short of height: a one-line title, and a slot that can collapse. */
  compact?: boolean
  /** A panel over a short sheet: as `compact`, and without the date and the quiet ad line. */
  tight?: boolean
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

  return (
    <View
      className="w-full gap-3 pt-3"
      style={{ paddingLeft: left, paddingRight: right }}
    >
      <View>
        {date === "" || tight ? null : (
          <Text
            className="text-base font-medium"
            style={{ color: sheet.tint }}
            numberOfLines={1}
          >
            {date}
          </Text>
        )}
        <View className="flex-row items-center">
          <View className="flex-1">
            <Text
              className="text-xl font-bold"
              style={{ color: sheet.ink }}
              numberOfLines={compact || tight ? 1 : 2}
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
            accessibilityRole="button"
            accessibilityLabel={`Go to the show ${show.title}`}
            onPress={onShow}
          >
            {show.title}
          </Text>
        ) : null}
      </View>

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
        compact={compact || tight}
        quietLine={!tight}
      />

      <Transport onPanel={onPanel} />

      {VolumeView === null ? null : (
        <View className="flex-row items-center gap-3">
          <SFIcon
            name="speaker.fill"
            size={16}
            color={sheet.muted}
            fallback={Volume1}
          />
          <VolumeView
            light={isLightSheet(sheet.top)}
            fill={sheet.fill}
            track={sheet.rest}
            label="Volume"
            style={{ flex: 1, height: 40 }}
          />
          <SFIcon
            name="speaker.wave.3.fill"
            size={16}
            color={sheet.muted}
            fallback={Volume2}
          />
        </View>
      )}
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
function Transport({ onPanel }: { onPanel: (panel: PlayerPanel) => void }) {
  const isPlaying = usePlayerValue((v) => v.isPlaying)
  const isBuffering = usePlayerValue((v) => v.isBuffering)
  // The row reads these two; the rest of the state is taken as it is now.
  const view = useMemo(
    () => ({ ...player.getView(), isPlaying, isBuffering }),
    [isPlaying, isBuffering],
  )
  return <PlayerTransport view={view} onPanel={onPanel} />
}
