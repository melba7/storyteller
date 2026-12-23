// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Volume1, Volume2 } from "lucide-react-native"
import { View } from "react-native"

import { isLightSheet } from "@/modules/podcasts/playerSheet"
import { VolumeView } from "@/modules/podcasts/volumeView"

import { SFIcon } from "./SFIcon"
import { useSheet } from "./playerSheetContext"

/** The phone's own volume slider between two speakers. Nothing where there is no such slider. */
export function PlayerVolume() {
  const sheet = useSheet()
  if (VolumeView === null) return null
  return (
    <View className="flex-row items-center gap-3">
      <SFIcon
        name="speaker.fill"
        size={16}
        color={sheet.muted}
        fallback={Volume1}
      />
      <VolumeView
        light={isLightSheet(sheet.top)}
        fill={sheet.fill}
        track={sheet.rest}
        label="Volume"
        style={{ flex: 1, height: 40 }}
      />
      <SFIcon
        name="speaker.wave.3.fill"
        size={16}
        color={sheet.muted}
        fallback={Volume2}
      />
    </View>
  )
}
