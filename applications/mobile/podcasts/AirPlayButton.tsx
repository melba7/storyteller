// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Airplay } from "lucide-react-native"
import { View } from "react-native"

import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { ROW_SYMBOL } from "@/apple-look/player/PlayerRow"
import { AirPlayView } from "@/modules/podcasts/airPlayView"

import { SFIcon } from "./SFIcon"

/** iOS hands no touch to what is fainter than .01. */
const UNSEEN = 0.02

/**
 * The AirPlay button in the last row of both players. iOS's own button opens the list of speakers,
 * but draws its symbol in white only. So the symbol is drawn here, like the ones beside it, and
 * iOS's button lies over it unseen.
 */
export function AirPlayButton() {
  const { tint } = usePlayerColors()
  if (AirPlayView === null) return null
  return (
    <View className="size-11 items-center justify-center">
      <SFIcon
        name="airplay.audio"
        size={ROW_SYMBOL}
        weight="semibold"
        color={tint}
        fallback={Airplay}
      />
      <View className="absolute inset-0" style={{ opacity: UNSEEN }}>
        <AirPlayView
          label="AirPlay, choose a speaker or headphones"
          style={{ flex: 1 }}
        />
      </View>
    </View>
  )
}
