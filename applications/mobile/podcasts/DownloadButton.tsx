// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Laptop } from "lucide-react-native"
import { Pressable, View } from "react-native"

import { BUTTON } from "@/apple-look/look"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { adsToShow } from "@/modules/podcasts/adLine"
import { MAC_MARKS, withAds } from "@/modules/podcasts/ads"
import { downloadLook, downloadPressWords } from "@/modules/podcasts/downloads"
import { downloadPlace } from "@/modules/podcasts/episodeLook"
import { Podcasts } from "@/modules/podcasts/index"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"
import { withTranscript } from "@/modules/podcasts/transcripts"

import { DownloadSign } from "./DownloadSign"
import { tap } from "./haptics"
import { useAdsInfo } from "./useAds"
import { pressDownload, useDownload } from "./useDownloads"
import { useTranscript } from "./useTranscripts"

interface Props {
  episode: Pick<
    StoredEpisode,
    "id" | "showId" | "title" | "audioUrl" | "audioType"
  >
}

/**
 * What the download is doing, in words: the size or "Downloading 40%", then what the
 * transcript and the ad scan are doing once the audio is on the phone. Empty when there is
 * nothing to say, and for an added file.
 */
export function useDownloadStatus(episode: Props["episode"]): string {
  const info = useDownload(episode.id)
  const transcript = useTranscript(episode.id)
  const ads = useAdsInfo(episode.id)
  if (Podcasts === null || isLocalEpisodeId(episode.id)) return ""
  const look = downloadLook(info, episode.title)
  // The transcript and the ads only matter once the audio is on the phone.
  const downloaded = info?.state === "downloaded"
  return withAds(
    withTranscript(look.status, downloaded ? transcript : undefined),
    adsToShow(downloaded, transcript, ads),
  )
}

/** The status line on the episode card. */
export function DownloadStatusLine({ episode }: { episode: Props["episode"] }) {
  const status = useDownloadStatus(episode)
  if (!status) return null
  const text = (
    <Text variant="caption" className="text-muted-foreground">
      {status}
    </Text>
  )
  // The Mac's marks come with a laptop symbol.
  return status.includes(MAC_MARKS) ? (
    <View className="flex-row items-center gap-1">
      <Icon as={Laptop} size={14} className="text-muted-foreground" />
      {text}
    </View>
  ) : (
    text
  )
}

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
  const box = { width: BUTTON.touch, height: BUTTON.touch }
  if (place === "sign") {
    return (
      <View
        className="items-center justify-center"
        style={box}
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
      style={box}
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
