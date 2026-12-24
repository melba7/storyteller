// LOFI-FORK: the podcasts section's screens (see FORK.md).
import {
  ArrowDownToLine,
  Check,
  CircleAlert,
  CircleArrowDown,
  Laptop,
  X,
} from "lucide-react-native"
import { ActivityIndicator, Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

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
import { PressableScale } from "./PressableScale"
import { SFIcon } from "./SFIcon"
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
  /** Springs smaller while pressed, with a tap (a button on a card). */
  springy?: boolean
  /** A list row's button: a grey arrow in a circle and a small ring, in a box of `size`. */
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
  const text = <Text className="text-muted-foreground text-sm">{status}</Text>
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

/**
 * The download button: an arrow to download, a ring while downloading (tap to cancel), a
 * check mark when done (tap to delete) and an alert mark after a failure (tap to try
 * again). Nothing where the app can't download.
 */
export function DownloadButton({
  episode,
  size = 36,
  tone = "default",
  ink = WHITE,
  springy = false,
  quiet = false,
}: Props) {
  const info = useDownload(episode.id)
  const themePrimary = useCSSVariable("--color-primary") as string
  const muted = useCSSVariable("--color-muted-foreground") as string
  const onColor = tone === "onColor"
  const primary = onColor ? ink : themePrimary
  const spinner = onColor ? ink : undefined
  // An added file's download is its only copy: no button, so it can't be deleted from here.
  if (Podcasts === null || isLocalEpisodeId(episode.id)) return null
  const look = downloadLook(info, episode.title)
  const inner = quiet ? 18 : Math.round(size / 2)
  const Press = springy ? PressableScale : Pressable
  return (
    <View className="flex-row items-center gap-2">
      <Press
        {...(springy ? {} : { className: "active:opacity-60" })}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: "center",
          justifyContent: "center",
        }}
        accessibilityRole="button"
        accessibilityLabel={look.label}
        onPress={() => pressDownload(look.action, episode)}
      >
        {look.icon === "download" && quiet ? (
          <SFIcon
            name="arrow.down.circle"
            size={22}
            color={muted}
            fallback={CircleArrowDown}
          />
        ) : null}
        {look.icon === "download" && !quiet ? (
          <Icon
            as={ArrowDownToLine}
            size={inner + 2}
            {...(onColor
              ? { color: ink }
              : { className: "text-muted-foreground" })}
          />
        ) : null}
        {look.icon === "waiting" ? (
          <ActivityIndicator
            color={spinner}
            accessibilityLabel="Waiting to download"
          />
        ) : null}
        {look.icon === "progress" ? (
          look.fraction === null ? (
            <ActivityIndicator
              color={spinner}
              accessibilityLabel="Downloading"
            />
          ) : (
            <View
              className="items-center justify-center"
              style={{
                width: quiet ? 24 : size - 4,
                height: quiet ? 24 : size - 4,
              }}
            >
              <ProgressRing
                fraction={look.fraction}
                size={quiet ? 24 : size - 4}
                color={primary}
              />
              <Icon
                as={X}
                size={quiet ? 12 : inner - 2}
                {...(onColor ? { color: ink } : { className: "text-primary" })}
              />
            </View>
          )
        ) : null}
        {look.icon === "done" ? (
          <View
            className={`items-center justify-center rounded-full ${onColor ? "border-2" : "bg-primary"}`}
            style={{
              width: inner + 6,
              height: inner + 6,
              borderColor: onColor ? ink : undefined,
            }}
          >
            <Icon
              as={Check}
              size={inner - 2}
              {...(onColor
                ? { color: ink }
                : { className: "text-primary-foreground" })}
            />
          </View>
        ) : null}
        {look.icon === "failed" ? (
          <Icon
            as={CircleAlert}
            size={inner + 4}
            {...(onColor ? { color: ink } : { className: "text-destructive" })}
          />
        ) : null}
      </Press>
    </View>
  )
}
