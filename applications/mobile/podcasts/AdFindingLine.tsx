// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Laptop } from "lucide-react-native"
import { View } from "react-native"

import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { playerAdLine } from "@/modules/podcasts/adLine"
import { MAC_MARKS } from "@/modules/podcasts/ads"
import { skippingAnyFor } from "@/modules/podcasts/downloads"
import { Podcasts } from "@/modules/podcasts/index"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import { NOTE_MAX_SCALE } from "@/modules/podcasts/noteSlot"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"

import { useSheet } from "./playerSheetContext"
import { useMainAdSettings } from "./useAdSettings"
import { useAdsInfo } from "./useAds"
import { useDownload } from "./useDownloads"
import { useTranscript } from "./useTranscripts"

/**
 * The text of the quiet line that says how ad finding is going for this episode, only while
 * Skip ads is on: "Finding ads, 40% transcribed", "3 ads found", the reason ads can't be
 * found, or that a plain stream can't be skipped. Empty when there is nothing to say.
 */
export function useAdFindingLine(
  episode: Pick<StoredEpisode, "id">,
  show: Show | null,
): string {
  const main = useMainAdSettings(episode.id)
  const skipAds = main !== null && skippingAnyFor(show?.settings, main)
  const download = useDownload(episode.id)
  const transcript = useTranscript(episode.id)
  const ads = useAdsInfo(episode.id)
  const streamsPlain = usePlayerValue(
    (view) => view.episode?.id === episode.id && view.streamsPlain,
  )
  const checkingStart = usePlayerValue(
    (view) => view.episode?.id === episode.id && view.checkingStart,
  )
  const macMarks = usePlayerValue(
    (view) => view.episode?.id === episode.id && view.macMarks,
  )
  if (Podcasts === null) return ""
  return playerAdLine({
    episodeId: episode.id,
    skipAds,
    download,
    transcript,
    ads,
    streamsPlain,
    checkingStart,
    macMarks,
  })
}

/** The quiet line, up to two lines, centred. */
export function AdFindingLine({ line }: { line: string }) {
  const sheet = useSheet()
  if (line === "") return null
  const text = (
    <Text
      className="text-center text-xs"
      style={{ color: sheet.muted }}
      numberOfLines={2}
      maxFontSizeMultiplier={NOTE_MAX_SCALE}
      accessibilityLabel={line}
    >
      {line}
    </Text>
  )
  // The Mac's marks come with a laptop symbol.
  return line === MAC_MARKS ? (
    <View className="flex-row items-center justify-center gap-1">
      <Icon as={Laptop} size={12} color={sheet.muted} />
      {text}
    </View>
  ) : (
    text
  )
}
