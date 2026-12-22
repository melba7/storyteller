// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { View } from "react-native"

import { AirPlayView } from "@/modules/podcasts/airPlayView"
import { isLightSheet } from "@/modules/podcasts/playerSheet"

import { useSheet } from "./playerSheetContext"

/** The AirPlay button in the player's transport row: iOS's own list of speakers. */
export function AirPlayButton() {
  const sheet = useSheet()
  if (AirPlayView === null) return null
  return (
    <View className="h-11 items-center justify-center">
      {/* 44 pt to tap; the native view draws its glyph at 28 pt in the middle. */}
      <AirPlayView
        label="AirPlay, choose a speaker or headphones"
        light={isLightSheet(sheet.top)}
        style={{ width: 44, height: 44 }}
      />
    </View>
  )
}
