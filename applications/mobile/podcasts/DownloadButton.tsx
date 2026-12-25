// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CircleAlert, CircleArrowDown, Laptop } from "lucide-react-native"
import { ActivityIndicator, Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { adsToShow } from "@/modules/podcasts/adLine"
import { MAC_MARKS, withAds } from "@/modules/podcasts/ads"
import { downloadLook } from "@/modules/podcasts/downloads"
import { Podcasts } from "@/modules/podcasts/index"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"
import { withTranscript } from "@/modules/podcasts/transcripts"

import { ProgressRing } from "./PlayButton"
import { SFIcon } from "./SFIcon"
import { tap } from "./haptics"
import { useAdsInfo } from "./useAds"
import { pressDownload, useDownload } from "./useDownloads"
import { useTranscript } from "./useTranscripts"

interface Props {
  episode: Pick<
    StoredEpisode,
    "id" | "showId" | "title" | "audioUrl" | "audioType"
  >
  size?: number
  /** "onColor" draws everything in white, for a button on a coloured surface. */
  tone?: "default" | "onColor"
  /** With "onColor": the ink to draw in instead of white (a card whose colour is light). */
  ink?: string
  /** Kept for its callers: every button now dims while pressed and is felt. */
  springy?: boolean
  /** A list row's button: a quiet arrow in a circle and a small ring, in a box of `size`. */
  quiet?: boolean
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

const WHITE = "#ffffff"

/** A row's ring while an episode loads, and the thickness of its line. */
const ROW_RING = 16
const ROW_RING_LINE = 2

/**
 * The download button: a round arrow to download, a ring while it loads (tap to cancel), a filled
 * arrow when the episode is on the phone (tap to delete) and an alert after a failure (tap to try
 * again). Nothing where the app can't download.
 */
export function DownloadButton({
  episode,
  size = 36,
  tone: ground = "default",
  ink = WHITE,
  quiet = false,
}: Props) {
  const info = useDownload(episode.id)
  const tone = useTone()
  // An added file's download is its only copy: no button, so it can't be deleted from here.
  if (Podcasts === null || isLocalEpisodeId(episode.id)) return null
  const look = downloadLook(info, episode.title)
  const onColor = ground === "onColor"
  const strong = onColor ? ink : tone.accent
  const color = onColor ? ink : quiet ? tone.quiet : tone.accent
  const symbol = quiet ? 19 : Math.round(size * 0.55)
  const ring = quiet ? ROW_RING : Math.round(size * 0.55)
  return (
    <Pressable
      className="items-center justify-center active:opacity-60"
      style={{ width: size, height: size }}
      hitSlop={Math.max(0, (BUTTON.touch - size) / 2)}
      accessibilityRole="button"
      accessibilityLabel={look.label}
      onPress={() => {
        tap()
        pressDownload(look.action, episode)
      }}
    >
      {look.icon === "progress" && look.fraction !== null ? (
        <View style={{ width: ring, height: ring }}>
          <ProgressRing
            fraction={look.fraction}
            size={ring}
            color={strong}
            line={ROW_RING_LINE}
          />
        </View>
      ) : look.icon === "waiting" || look.icon === "progress" ? (
        <ActivityIndicator color={color} />
      ) : look.icon === "failed" ? (
        <SFIcon
          name="exclamationmark.circle"
          size={symbol}
          color={color}
          fallback={CircleAlert}
        />
      ) : (
        <SFIcon
          name={
            look.icon === "done"
              ? "arrow.down.circle.fill"
              : "arrow.down.circle"
          }
          size={symbol}
          color={color}
          fallback={CircleArrowDown}
        />
      )}
    </Pressable>
  )
}
