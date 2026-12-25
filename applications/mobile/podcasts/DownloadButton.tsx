// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Pressable, View } from "react-native"

import { BUTTON } from "@/apple-look/look"
import { downloadLook, downloadPressWords } from "@/modules/podcasts/downloads"
import { downloadPlace } from "@/modules/podcasts/episodeLook"
import { DOWNLOAD } from "@/modules/podcasts/episodeRowSize"
import { Podcasts } from "@/modules/podcasts/index"
import { type StoredEpisode } from "@/modules/podcasts/library"

import { DownloadSign } from "./DownloadSign"
import { tap } from "./haptics"
import { pressDownload, useDownload } from "./useDownloads"

interface Props {
  episode: Pick<
    StoredEpisode,
    "id" | "showId" | "title" | "audioUrl" | "audioType"
  >
}

/** Beside a long pill with large letters the square gets narrower, not the sign in its middle. */
const PLACE = {
  width: BUTTON.touch,
  height: BUTTON.touch,
  flexShrink: 1,
  minWidth: DOWNLOAD.size,
} as const

/**
 * The place of a row's or a card's download, before its dots. Until the episode is on the phone it
 * is a button: a tap downloads, cancels or tries again. Then it is only the sign, and a finger there
 * does what the row or the card under it does. Its words to VoiceOver are only what a tap does.
 */
export function DownloadButton({ episode }: Props) {
  const info = useDownload(episode.id)
  const place =
    Podcasts === null ? null : downloadPlace(episode.id, info?.state)
  if (place === null) return null
  if (place === "sign") {
    return (
      <View
        className="items-center justify-center"
        style={PLACE}
        pointerEvents="none"
      >
        <DownloadSign info={info} />
      </View>
    )
  }
  const { action } = downloadLook(info, episode.title)
  return (
    <Pressable
      className="items-center justify-center active:opacity-60"
      style={PLACE}
      accessibilityRole="button"
      accessibilityLabel={downloadPressWords(action, episode.title)}
      onPress={() => {
        tap()
        pressDownload(action, episode)
      }}
    >
      <DownloadSign info={info} />
    </Pressable>
  )
}
