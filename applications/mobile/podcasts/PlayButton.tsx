// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Pause, Play } from "lucide-react-native"
import { ActivityIndicator, Pressable, View } from "react-native"
import Svg, { Circle } from "react-native-svg"

import { SmallPill } from "@/apple-look/Buttons"
import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { capsuleLook } from "@/modules/podcasts/episodeRowLook"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"

import { SFIcon } from "./SFIcon"
import { tap } from "./haptics"
import { useEpisodeSpeed } from "./useListenSpeed"

/** What an episode's play button shows. */
type Status = "idle" | "playing" | "buffering"

/** Plays, pauses or resumes one episode. Draws again only when this episode's status changes. */
export function useEpisodeStatus(episodeId: string): Status {
  return usePlayerValue((view): Status => {
    if (view.episode?.id !== episodeId) return "idle"
    if (view.isBuffering) return "buffering"
    return view.isPlaying ? "playing" : "idle"
  })
}

export function pressEpisode(
  episode: StoredEpisode,
  show: Show | null,
  status: Status,
) {
  // A loading episode is paused by a tap (see `togglePlayPause`); only an idle one is started.
  if (status === "idle") void player.playEpisode(episode, show)
  else void player.togglePlayPause()
}

const RING_WIDTH = 3
const RING_GAP = 2

/** A ring: a faint track and the done part on top, from the top. `line` is how thick it is. */
export function ProgressRing({
  fraction,
  size,
  color,
  line = RING_WIDTH,
}: {
  fraction: number
  size: number
  color: string
  line?: number
}) {
  const radius = (size - line) / 2
  const circumference = 2 * Math.PI * radius
  const common = {
    cx: size / 2,
    cy: size / 2,
    r: radius,
    strokeWidth: line,
    fill: "none",
  }
  return (
    <Svg
      width={size}
      height={size}
      style={{ position: "absolute" }}
      pointerEvents="none"
    >
      <Circle {...common} stroke={color} strokeOpacity={0.2} />
      {fraction > 0 ? (
        <Circle
          {...common}
          stroke={color}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - fraction)}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      ) : null}
    </Svg>
  )
}

interface Props {
  episode: StoredEpisode
  show: Show | null
  size?: number
  /** The listened share (0 to 1) to draw as a ring; null draws no ring. */
  ring?: number | null
}

/** Play, or pause while the episode plays or loads: a tap on it does what it shows. */
const PLAY = { name: "play.fill", fallback: Play, filled: true } as const
const PAUSE = { name: "pause.fill", fallback: Pause, filled: true } as const

/**
 * The round play or pause button on a card or a row, with a progress ring when asked. It is `size`
 * big and has 44 to touch.
 */
export function PlayButton({ episode, show, size = 36, ring = null }: Props) {
  const status = useEpisodeStatus(episode.id)
  const { accent, pill } = useTone()
  // The room for the ring is kept even when there is none, so rows line up.
  const outer = size + 2 * (RING_WIDTH + RING_GAP)
  const playing = status === "playing"
  return (
    <Pressable
      className="items-center justify-center active:opacity-60"
      style={{ width: outer, height: outer }}
      hitSlop={Math.max(0, (BUTTON.touch - outer) / 2)}
      accessibilityRole="button"
      accessibilityLabel={`${playing ? "Pause" : "Play"} ${episode.title}`}
      onPress={() => {
        tap()
        pressEpisode(episode, show, status)
      }}
    >
      {ring === null ? null : (
        <ProgressRing fraction={ring} size={outer} color={accent} />
      )}
      <View
        className="items-center justify-center rounded-full"
        style={{ width: size, height: size, backgroundColor: pill }}
      >
        {status === "buffering" ? (
          <ActivityIndicator color={accent} accessibilityLabel="Loading" />
        ) : (
          <SFIcon
            {...(playing ? PAUSE : PLAY)}
            size={Math.round(size * 0.44)}
            color={accent}
          />
        )}
      </View>
    </Pressable>
  )
}

/**
 * The small pill of a row: play with the episode's length, for a started one a short bar and the
 * time left, and pause while it plays. Its words are read with the episode's title.
 */
export function PlayCapsule({
  episode,
  show,
}: {
  episode: StoredEpisode
  show: Show | null
}) {
  const status = useEpisodeStatus(episode.id)
  const look = capsuleLook(episode, useEpisodeSpeed(episode, show))
  const going = status !== "idle"
  const word = going ? "Pause" : "Play"
  return (
    <SmallPill
      symbol={going ? PAUSE : PLAY}
      label={look.label || word}
      {...(look.progress === null ? {} : { heard: look.progress })}
      accessibilityLabel={[`${word} ${episode.title}`, look.spoken]
        .filter((part) => part !== "")
        .join(", ")}
      onPress={() => {
        tap()
        pressEpisode(episode, show, status)
      }}
    />
  )
}
