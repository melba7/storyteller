// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Pause, Play } from "lucide-react-native"
import { View } from "react-native"

import { SmallPill } from "@/apple-look/Buttons"
import { capsuleLook } from "@/modules/podcasts/episodeRowLook"
import { END_OUT } from "@/modules/podcasts/episodeRowSize"
import { Podcasts } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"

import { DownloadButton } from "./DownloadButton"
import { EpisodeMenuButton, type EpisodeMenuState } from "./EpisodeMenu"
import { pressEpisode, useEpisodeStatus } from "./PlayButton"
import { useDownloadState } from "./useDownloads"
import { useEpisodeSpeed } from "./useListenSpeed"

/** The play button of a card or a row: what is left of it, with a short bar once it was started. */
export function EpisodePill({
  episode,
  show,
  onPlay,
}: {
  episode: StoredEpisode
  show: Show | null
  /** Starts it, for an episode of Up Next; left out, the episode itself is played. */
  onPlay?: (() => void) | undefined
}) {
  const status = useEpisodeStatus(episode.id)
  const look = capsuleLook(episode, useEpisodeSpeed(episode, show))
  const playing = status !== "idle"
  const word = playing ? "Pause" : "Play"
  return (
    // The pill stands at its parent's start: this one lets a row put it in its middle.
    <View>
      <SmallPill
        label={look.label || word}
        symbol={
          playing
            ? { name: "pause.fill", fallback: Pause, filled: true }
            : { name: "play.fill", fallback: Play, filled: true }
        }
        {...(look.progress === null ? {} : { heard: look.progress })}
        accessibilityLabel={[`${word} ${episode.title}`, look.spoken]
          .filter((part) => part !== "")
          .join(", ")}
        onPress={() => {
          if (onPlay && !playing) onPlay()
          else pressEpisode(episode, show, status)
        }}
      />
    </View>
  )
}

/**
 * What a row and a card end with: how the episode's download stands, and the dots of its menu. In
 * Downloaded (`onPhone`) every row would say that it is there, so one says only what is not there yet.
 */
export function EpisodeEnd({
  episode,
  menu,
  onPhone = false,
}: {
  episode: StoredEpisode
  menu: EpisodeMenuState
  onPhone?: boolean
}) {
  const isThere = useDownloadState(episode.id) === "downloaded"
  return (
    // The dots end where the words do; the areas to touch reach past them, and past the line.
    <View
      className="-my-2 ml-auto shrink flex-row items-center"
      style={{ marginRight: -END_OUT }}
      pointerEvents="box-none"
    >
      {onPhone && isThere ? null : <DownloadButton episode={episode} />}
      {Podcasts === null ? null : (
        <EpisodeMenuButton menu={menu} title={episode.title} />
      )}
    </View>
  )
}
