// LOFI-FORK: the phone's volume in both players (see docs/POLISH-DESIGN.md, FORK.md).
import { Volume1, Volume2 } from "lucide-react-native"
import { View } from "react-native"

import { VolumeView } from "@/modules/podcasts/volumeView"
import { SFIcon } from "@/podcasts/SFIcon"

import { usePlayerColors } from "./PlayerGround"
import { ROW } from "./playerPlan"

/** For the frame's `middle`: nothing where the phone has no such slider. */
export const VOLUME_HEIGHT = VolumeView === null ? 0 : ROW.volume

/** The phone's own volume slider between two quiet speakers. */
export function PlayerVolume() {
  const colors = usePlayerColors()
  if (VolumeView === null) return null
  return (
    <View className="flex-row items-center gap-3">
      <SFIcon
        name="speaker.fill"
        size={13}
        color={colors.muted}
        fallback={Volume1}
      />
      <VolumeView
        light={false}
        fill={colors.fill}
        track={colors.rest}
        label="Volume"
        style={{ flex: 1, height: ROW.volume }}
      />
      <SFIcon
        name="speaker.wave.3.fill"
        size={13}
        color={colors.muted}
        fallback={Volume2}
      />
    </View>
  )
}
