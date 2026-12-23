// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { View } from "react-native"

import { usePlayerValue } from "@/modules/podcasts/playerInstance"

import {
  PlayPauseButton,
  SkipBackButton,
  SkipForwardButton,
} from "./PlayerTransport"

/** The play button's disc is this much smaller than the bar, so it does not touch the bar's edges. */
const DISC_MARGIN = 8
/** The skip buttons are as tall as the player's, or as the bar if that is less. */
const SKIP_BOX = 56

/**
 * The page's bottom bar: skip back, play or pause and skip forward, the same buttons as the
 * player's own row (same labels, icons, seconds and behaviour). `height` is the bar's height
 * from the transcript frame (52 on a short screen, else 64), which is also the play box.
 */
export function TranscriptBar({
  height,
  left,
  right,
}: {
  height: number
  /** The space left and right, so the buttons sit in the same column as the lines. */
  left: number
  right: number
}) {
  const isPlaying = usePlayerValue((v) => v.isPlaying)
  const isBuffering = usePlayerValue((v) => v.isBuffering)
  return (
    <View
      testID="podcasts-transcript-bar"
      className="flex-row items-center justify-around"
      style={{ height, paddingLeft: left, paddingRight: right }}
    >
      <SkipBackButton box={Math.min(SKIP_BOX, height)} />
      <PlayPauseButton
        isPlaying={isPlaying}
        isBuffering={isBuffering}
        box={height}
        disc={height - DISC_MARGIN}
      />
      <SkipForwardButton box={Math.min(SKIP_BOX, height)} />
    </View>
  )
}
