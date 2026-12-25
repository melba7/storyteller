// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { View } from "react-native"

import { AirPlayView } from "@/modules/podcasts/airPlayView"

/** The native view draws its symbol 19 points wide, and the ones beside it are about 23. */
const SCALE = 1.2
/** iOS draws it white. As quiet as the symbols beside it, it is this much see-through. */
const QUIET = 0.7

/** The AirPlay button in the player's last row: iOS's own list of speakers. */
export function AirPlayButton() {
  if (AirPlayView === null) return null
  return (
    <View
      className="size-11 items-center justify-center"
      style={{ opacity: QUIET }}
    >
      {/* As much smaller as it is drawn larger, so a finger still has 44 points. */}
      <AirPlayView
        label="AirPlay, choose a speaker or headphones"
        light={false}
        style={{
          width: 44 / SCALE,
          height: 44 / SCALE,
          transform: [{ scale: SCALE }],
        }}
      />
    </View>
  )
}
