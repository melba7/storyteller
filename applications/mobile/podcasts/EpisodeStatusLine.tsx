// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import { useEffect, useState } from "react"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { episodeStatus } from "@/modules/podcasts/episodeStatus"
import { Podcasts } from "@/modules/podcasts/index"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"

import { useAdsInfo } from "./useAds"
import { useDownload } from "./useDownloads"
import { useTranscript } from "./useTranscripts"

/**
 * How long the last words stay when there is nothing to say: between the end of the download and the
 * start of the transcript there is a moment like that, and the notes would jump up and down again.
 */
const STAYS = 1000

/**
 * The line under an episode's buttons: how far its download or its transcript is, or what went wrong
 * with them. Nothing at rest, and nothing for an added file, which is its own only copy.
 */
export function EpisodeStatusLine({ episodeId }: { episodeId: string }) {
  const tone = useTone()
  const download = useDownload(episodeId)
  const transcript = useTranscript(episodeId)
  const ads = useAdsInfo(episodeId)
  const { words, spoken } = episodeStatus({ download, transcript, ads })
  const [kept, setKept] = useState({ words, spoken })
  useEffect(() => {
    const timer = setTimeout(
      () => setKept({ words, spoken }),
      words === "" ? STAYS : 0,
    )
    return () => clearTimeout(timer)
  }, [words, spoken])
  if (Podcasts === null || isLocalEpisodeId(episodeId)) return null
  const line = words === "" ? kept : { words, spoken }
  if (line.words === "") return null
  return (
    <Text
      variant="caption"
      style={{ color: tone.quiet, fontVariant: ["tabular-nums"] }}
      accessibilityLabel={line.spoken}
    >
      {line.words}
    </Text>
  )
}
