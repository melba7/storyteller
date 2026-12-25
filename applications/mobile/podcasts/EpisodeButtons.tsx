// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Pause, Play } from "lucide-react-native"
import { View } from "react-native"

import { SmallPill } from "@/apple-look/Buttons"
import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { downloadLook } from "@/modules/podcasts/downloads"
import { capsuleLook } from "@/modules/podcasts/episodeRowLook"
import { END_OUT } from "@/modules/podcasts/episodeRowSize"
import { Podcasts } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"
import { isPreviewId } from "@/modules/podcasts/preview"

import { DownloadButton } from "./DownloadButton"
import { EpisodeMenuButton, type EpisodeMenuState } from "./EpisodeMenu"
import { pressEpisode, useEpisodeStatus } from "./PlayButton"
import { useDownload } from "./useDownloads"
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

/** The dots that open an episode's menu, and the download arrow until it is on the phone. */
export function EpisodeEnd({
  episode,
  menu,
}: {
  episode: StoredEpisode
  menu: EpisodeMenuState
}) {
  const { quiet, kind } = useTone()
  const look = downloadLook(useDownload(episode.id), episode.title)
  const canDownload =
    !isLocalEpisodeId(episode.id) &&
    !isPreviewId(episode.id) &&
    look.icon !== "done"
  return (
    // The dots end where the words do; the areas to touch reach past them.
    <View
      className="ml-auto flex-row items-center"
      style={{ marginRight: -END_OUT }}
    >
      {canDownload ? (
        <DownloadButton
          episode={episode}
          size={BUTTON.touch}
          quiet
          {...(kind === "cover" ? { tone: "onColor", ink: quiet } : {})}
        />
      ) : null}
      {Podcasts === null ? null : (
        <EpisodeMenuButton menu={menu} title={episode.title} />
      )}
    </View>
  )
}
