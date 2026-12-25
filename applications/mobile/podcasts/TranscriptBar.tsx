// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { View } from "react-native"

import { PlayButton, SkipButton } from "@/apple-look/player/PlayerTransport"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"

import { useSkipLooks } from "./PlayerTransport"

/**
 * Back, play or pause and forward at the foot of the transcript: the player's own buttons, with
 * the same words, symbols and seconds.
 */
export function TranscriptBar({ height }: { height: number }) {
  const isPlaying = usePlayerValue((v) => v.isPlaying)
  const isBuffering = usePlayerValue((v) => v.isBuffering)
  const looks = useSkipLooks()
  return (
    <View
      testID="podcasts-transcript-bar"
      className="flex-row items-center justify-center gap-6"
      style={{ height }}
    >
      <SkipButton {...looks.back} />
      <PlayButton
        playing={isPlaying}
        buffering={isBuffering}
        onPlay={() => void player.togglePlayPause()}
      />
      <SkipButton {...looks.forward} />
    </View>
  )
}
