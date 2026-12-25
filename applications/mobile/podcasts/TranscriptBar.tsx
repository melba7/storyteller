// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { View } from "react-native"

import { usePlayerSpot } from "@/apple-look/player/PlayerGround"
import {
  PlacedRow,
  PlayButton,
  SkipButton,
} from "@/apple-look/player/PlayerTransport"
import { ROW, transportPlaces } from "@/apple-look/player/playerPlan"
import { shownState } from "@/modules/podcasts/playback"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"

import { useSkipLooks } from "./PlayerTransport"

/** Back, play and forward at the foot of the transcript, as far apart as in the player. */
export function TranscriptBar({
  place,
}: {
  place: { left: number; top: number; width: number }
}) {
  const { width } = usePlayerSpot()
  const isPlaying = usePlayerValue((v) => shownState(v).playing)
  const isBuffering = usePlayerValue((v) => shownState(v).buffering)
  const looks = useSkipLooks()
  return (
    <View
      testID="podcasts-transcript-bar"
      className="absolute"
      style={{ ...place }}
    >
      <PlacedRow
        places={transportPlaces(width).slice(1, 4)}
        height={ROW.buttons}
      >
        <SkipButton {...looks.back} />
        <PlayButton
          playing={isPlaying}
          buffering={isBuffering}
          onPlay={() => void player.togglePlayPause()}
        />
        <SkipButton {...looks.forward} />
      </PlacedRow>
    </View>
  )
}
