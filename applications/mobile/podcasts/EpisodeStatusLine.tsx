// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { episodeStatus } from "@/modules/podcasts/episodeStatus"
import { Podcasts } from "@/modules/podcasts/index"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"

import { useAdsInfo } from "./useAds"
import { useDownload } from "./useDownloads"
import { useTranscript } from "./useTranscripts"

/**
 * The line under an episode's buttons: how far its download or its transcript is, or what went wrong
 * with them. Nothing at rest, and nothing for an added file, which is its own only copy.
 */
export function EpisodeStatusLine({ episodeId }: { episodeId: string }) {
  const tone = useTone()
  const download = useDownload(episodeId)
  const transcript = useTranscript(episodeId)
  const ads = useAdsInfo(episodeId)
  if (Podcasts === null || isLocalEpisodeId(episodeId)) return null
  const { words, spoken } = episodeStatus({ download, transcript, ads })
  if (words === "") return null
  return (
    <Text
      variant="caption"
      style={{ color: tone.quiet, fontVariant: ["tabular-nums"] }}
      accessibilityLabel={spoken}
    >
      {words}
    </Text>
  )
}
