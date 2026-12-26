// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { RotateCcw, RotateCw } from "lucide-react-native"

import {
  PlayerTransport as Transport,
  type SkipLook,
} from "@/apple-look/player/PlayerTransport"
import { shownState } from "@/modules/podcasts/playback"
import { skipLabel } from "@/modules/podcasts/playbackSettings"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { skipSymbol } from "@/modules/podcasts/playerLook"

import { usePlaybackSettings } from "./usePlaybackSettings"
import { useSleepMenu } from "./usePlayerSleep"
import { useSpeedMenu } from "./usePlayerSpeed"

/** Back and ahead by the listener's own number of seconds (Settings > Playback). */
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

/** Speed, back, play, forward and the sleep timer of what plays. Both sides open a menu. */
export function PlayerTransport() {
  const playing = usePlayerValue((v) => shownState(v).playing)
  const buffering = usePlayerValue((v) => shownState(v).buffering)
  const looks = useSkipLooks()
  const speed = useSpeedMenu()
  const sleep = useSleepMenu()
  return (
    <Transport
      speed={speed}
      back={looks.back}
      playing={playing}
      buffering={buffering}
      onPlay={() => void player.togglePlayPause()}
      forward={looks.forward}
      sleep={sleep}
    />
  )
}
