// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { List, MessageSquareQuote } from "lucide-react-native"

import { PlayerRow } from "@/apple-look/player/PlayerRow"
import { type AdMark } from "@/modules/podcasts/ads"
import { AirPlayView } from "@/modules/podcasts/airPlayView"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import {
  SKIP_AD_ACCESSIBILITY,
  SKIP_AD_LABEL,
  adPlaying,
} from "@/modules/podcasts/skipAdLook"

import { AirPlayButton } from "./AirPlayButton"
import { type PlayerPanel } from "./playerPanel"
import { useAskNote } from "./useAskNote"
import { pressSkipAd } from "./useMissedNote"

/**
 * The player's last row: the transcript, AirPlay, Skip Ad and Playing Next. The transcript and the
 * queue are lit while they show, and closed by the same button. Skip Ad is always said in words, and
 * as quiet as the symbols beside it until an ad is being played: then it is amber.
 */
export function PlayerToolbar({
  lit,
  onPanel,
  onTranscript,
  marks,
}: {
  lit: PlayerPanel
  onPanel: (panel: PlayerPanel) => void
  /** Opens the transcript, or closes it while it is there. */
  onTranscript: () => void
  marks: readonly AdMark[]
}) {
  const asked = useAskNote() !== null
  const inAd = usePlayerValue((v) => adPlaying(marks, v.position, v.duration))
  const queue = lit === "queue"
  const transcript = lit === "transcript"
  return (
    <PlayerRow
      items={[
        {
          key: "transcript",
          symbol: "quote.bubble",
          fallback: MessageSquareQuote,
          label: transcript ? "Close the transcript" : "Transcript",
          lit: transcript,
          onPress: onTranscript,
          ...(transcript ? { testID: "podcasts-transcript-close" } : {}),
        },
        ...(AirPlayView === null
          ? []
          : [{ key: "airplay", node: <AirPlayButton /> }]),
        {
          key: "skip-ad",
          words: SKIP_AD_LABEL,
          label: SKIP_AD_ACCESSIBILITY,
          onPress: () => pressSkipAd(marks),
          amber: asked || inAd,
        },
        {
          key: "queue",
          symbol: "list.bullet",
          fallback: List,
          label: "Playing Next",
          lit: queue,
          onPress: () => onPanel(queue ? "art" : "queue"),
        },
      ]}
    />
  )
}
