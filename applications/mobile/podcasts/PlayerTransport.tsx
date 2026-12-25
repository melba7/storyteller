// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { RotateCcw, RotateCw } from "lucide-react-native"
import { useState } from "react"

import {
  PlayerTransport as Transport,
  type SkipLook,
} from "@/apple-look/player/PlayerTransport"
import { skipLabel } from "@/modules/podcasts/playbackSettings"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { skipSymbol, speedWords } from "@/modules/podcasts/playerLook"

import { SleepTimerSheet, useSleepWords } from "./SleepTimerSheet"
import { SpeedSheet } from "./SpeedPanel"
import { usePlaybackSettings } from "./usePlaybackSettings"

/** Back and ahead by the listener's own number of seconds (Profile > Playback). */
export function useSkipLooks(): { back: SkipLook; forward: SkipLook } {
  const { skipBack, skipForward } = usePlaybackSettings()
  return {
    back: {
      symbol: skipSymbol("back", skipBack),
      fallback: RotateCcw,
      badge: skipBack,
      label: skipLabel("back", skipBack),
      onPress: () => void player.skip(-skipBack),
    },
    forward: {
      symbol: skipSymbol("ahead", skipForward),
      fallback: RotateCw,
      badge: skipForward,
      label: skipLabel("ahead", skipForward),
      onPress: () => void player.skip(skipForward),
    },
  }
}

/** Speed, back, play, forward and the sleep timer of what plays, with the two sheets they open. */
export function PlayerTransport() {
  const playing = usePlayerValue((v) => v.isPlaying)
  const buffering = usePlayerValue((v) => v.isBuffering)
  const rate = usePlayerValue((v) => v.rate)
  const looks = useSkipLooks()
  const speed = speedWords(rate)
  const sleep = useSleepWords()
  const [open, setOpen] = useState<"speed" | "sleep" | null>(null)
  return (
    <>
      <Transport
        speed={{
          text: speed.text,
          label: speed.accessibilityLabel,
          onPress: () => setOpen("speed"),
        }}
        back={looks.back}
        playing={playing}
        buffering={buffering}
        onPlay={() => void player.togglePlayPause()}
        forward={looks.forward}
        sleep={{
          text: sleep.text,
          label: sleep.accessibilityLabel,
          onPress: () => setOpen("sleep"),
        }}
      />
      <SpeedSheet
        visible={open === "speed"}
        onClose={() => setOpen(null)}
        rate={rate}
        onChange={(next) => void player.setRate(next)}
      />
      <SleepTimerSheet
        visible={open === "sleep"}
        onClose={() => setOpen(null)}
      />
    </>
  )
}
