// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { Ellipsis, Pause, Play } from "lucide-react-native"
import { Pressable, View } from "react-native"

import { UP_NEXT_CARD, upNextControlsRoom } from "@/apple-look/skeletonSizes"
import { Text } from "@/components/ui/text"
import { downloadLook } from "@/modules/podcasts/downloads"
import { ringFraction } from "@/modules/podcasts/episodeLook"
import { type ShelfEntry } from "@/modules/podcasts/home"
import {
  cardLine,
  cardPalette,
  plainText,
  timeLeftLabel,
} from "@/modules/podcasts/homeLook"
import { type Show } from "@/modules/podcasts/library"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"
import { isPreviewId } from "@/modules/podcasts/preview"
import { episodeHref, pushOnce } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { DownloadButton } from "./DownloadButton"
import { EpisodeMenu } from "./EpisodeMenu"
import { pressEpisode, useEpisodeStatus } from "./PlayButton"
import { PressableScale } from "./PressableScale"
import { useDownload } from "./useDownloads"
import { useEpisodeSpeed } from "./useListenSpeed"
import { useArtworkColor } from "./useWash"

/** Room kept under the words for the buttons row: its 44 pt, the 14 pt margin and a 12 pt gap. */
const CONTROLS_ROOM = upNextControlsRoom()

/**
 * The largest text size the words grow to. The card's height is fixed and the words stand on
 * its buttons, so at the largest sizes three lines of title pushed the top line out of the card.
 */
const WORDS_MAX_SCALE = 1.5

/** What a card shows when its show's colour is not known yet. */
const NEUTRAL = "#48484a"

/**
 * One card of Home's Up Next shelf: the artwork fading into its own colour, a line such as
 * "New · 17h ago", the title, a line of the notes, then the play capsule (with a short bar for
 * an episode in progress and the time left), a download button and the "..." menu. The artwork
 * and words open the episode; the capsule plays it.
 */
export function UpNextCard({
  entry,
  show,
  width,
  height,
  now,
}: {
  entry: ShelfEntry
  show: Show
  width: number
  height: number
  now: number
}) {
  const router = useRouter()
  const segments = useSegments()
  const { episode } = entry
  const color = useArtworkColor(show)
  const palette = cardPalette(color ?? NEUTRAL)
  const status = useEpisodeStatus(episode.id)
  const download = useDownload(episode.id)
  const look = downloadLook(download, episode.title)
  // An added file is its own only copy, and a preview episode has no download.
  const canDownload =
    !isLocalEpisodeId(episode.id) &&
    !isPreviewId(episode.id) &&
    look.icon !== "done"
  const fraction = ringFraction(episode)
  const started = fraction !== null && fraction > 0
  const speed = useEpisodeSpeed(episode, show)
  const left = timeLeftLabel(
    episode.durationSeconds,
    episode.positionSeconds,
    speed,
  )
  const line = cardLine(entry, now)
  const playing = status === "playing"

  return (
    <View
      style={{
        width,
        height,
        borderRadius: UP_NEXT_CARD.radius,
        overflow: "hidden",
        backgroundColor: palette.background,
      }}
    >
      {/* Only the artwork and the words open the episode; the buttons below are not inside
          this press, so the "..." doesn't open it and VoiceOver reaches each one. */}
      <PressableScale
        style={{ width, height }}
        accessibilityRole="button"
        accessibilityLabel={`${episode.title}, ${show.title}. ${line}`}
        onPress={() => pushOnce(router, episodeHref(segments, episode.id))}
      >
        <Artwork
          uri={episode.imageUrl ?? show.imageUrl}
          size={width}
          className="rounded-none border-0"
        />
        {/* The artwork's lower part fades into the card's colour. */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: width * 0.4,
            left: 0,
            right: 0,
            height: width * 0.6 + 1,
            backgroundImage: `linear-gradient(180deg, ${palette.background}00, ${palette.background})`,
          }}
        />
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            paddingHorizontal: 14,
            paddingBottom: CONTROLS_ROOM,
          }}
        >
          <Text
            className="text-sm font-semibold"
            style={{ color: palette.label }}
            numberOfLines={1}
            maxFontSizeMultiplier={WORDS_MAX_SCALE}
          >
            {line}
          </Text>
          <Text
            className="mt-0.5 text-xl leading-6 font-bold"
            style={{ color: palette.text }}
            numberOfLines={3}
            maxFontSizeMultiplier={WORDS_MAX_SCALE}
          >
            {episode.title}
          </Text>
          <Text
            className="mt-0.5 text-base"
            style={{ color: palette.text, opacity: 0.85 }}
            numberOfLines={1}
            maxFontSizeMultiplier={WORDS_MAX_SCALE}
          >
            {plainText(episode.notes)}
          </Text>
        </View>
      </PressableScale>
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: 14,
          paddingBottom: 14,
        }}
      >
        <View className="flex-row items-center gap-2">
          {/* On a narrow card the capsule gives way (its bar first), not the buttons. */}
          <PressableScale
            className="shrink"
            style={{
              minHeight: UP_NEXT_CARD.button,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingHorizontal: 12,
              borderRadius: UP_NEXT_CARD.button / 2,
              backgroundColor: palette.capsule,
            }}
            accessibilityRole="button"
            accessibilityLabel={`${playing ? "Pause" : "Play"} ${episode.title}${left ? `, ${left}` : ""}`}
            onPress={() => pressEpisode(episode, show, status)}
          >
            {playing ? (
              <Pause size={18} color={palette.text} fill={palette.text} />
            ) : (
              <Play size={18} color={palette.text} fill={palette.text} />
            )}
            {started ? (
              <View
                style={{
                  width: 32,
                  flexShrink: 100,
                  height: 4,
                  borderRadius: 2,
                  overflow: "hidden",
                  backgroundColor: palette.capsule,
                }}
              >
                <View
                  style={{
                    width: `${Math.round((fraction ?? 0) * 100)}%`,
                    height: 4,
                    backgroundColor: palette.text,
                  }}
                />
              </View>
            ) : null}
            {left ? (
              <Text
                className="shrink text-base font-bold"
                style={{ color: palette.text, fontVariant: ["tabular-nums"] }}
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {left}
              </Text>
            ) : null}
          </PressableScale>
          {/* The two round buttons stand together, at the right edge. */}
          <View className="-mr-1.5 ml-auto flex-row items-center">
            {canDownload ? (
              <DownloadButton
                episode={episode}
                size={UP_NEXT_CARD.button}
                tone="onColor"
                ink={palette.text}
                springy
              />
            ) : null}
            {/* The menu's own button lies over this one, so it has no press look of ours. */}
            <EpisodeMenu episode={episode} show={show}>
              <Pressable
                className="size-11 items-center justify-center"
                accessibilityLabel={`More for ${episode.title}`}
              >
                <Ellipsis size={24} color={palette.text} />
              </Pressable>
            </EpisodeMenu>
          </View>
        </View>
      </View>
    </View>
  )
}
