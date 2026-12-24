// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useRouter } from "expo-router"
import { List, MessageSquareQuote, SkipForward } from "lucide-react-native"
import { useState } from "react"
import { View, useWindowDimensions } from "react-native"

import { Text } from "@/components/ui/text"
import { chipRowSides } from "@/modules/podcasts/playerLook"
import {
  SKIP_AD_ACCESSIBILITY,
  SKIP_AD_LABEL,
} from "@/modules/podcasts/skipAdLook"
import { openTranscript } from "@/modules/podcasts/transcriptGate"

import { AirPlayButton } from "./AirPlayButton"
import { type PlayerPanel } from "./PlayerPages"
import { PressableScale } from "./PressableScale"
import { SFIcon } from "./SFIcon"
import { pick } from "./haptics"
import { useSheet } from "./playerSheetContext"
import { pressSkipAd } from "./useMissedNote"

/**
 * The player's bottom row: the transcript (its own page over the whole screen), AirPlay, Skip
 * ad and Playing Next, which is lit while the queue shows. Skip ad, the one pressed in a hurry,
 * is a capsule filled with the sheet's ink.
 */
export function PlayerToolbar({
  panel,
  onPanel,
}: {
  panel: PlayerPanel
  onPanel: (panel: PlayerPanel) => void
}) {
  const sheet = useSheet()
  const router = useRouter()
  const [rowWidth, setRowWidth] = useState<number | null>(null)
  const sides = chipRowSides(rowWidth, useWindowDimensions().width)
  const queue = panel === "queue"
  return (
    <View
      className="w-full flex-row items-center justify-between gap-1"
      style={{ paddingLeft: sides.left, paddingRight: sides.right }}
      onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
    >
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Transcript"
        onPress={() => openTranscript(router)}
      >
        <View className="size-11 items-center justify-center">
          <SFIcon
            name="quote.bubble"
            size={23}
            color={sheet.tint}
            fallback={MessageSquareQuote}
          />
        </View>
      </PressableScale>
      {/* Its own width also where there is no AirPlay button, so the row keeps its places. */}
      <View className="w-11">
        <AirPlayButton />
      </View>
      <PressableScale
        className="shrink"
        style={{ flexShrink: 1 }}
        accessibilityRole="button"
        accessibilityLabel={SKIP_AD_ACCESSIBILITY}
        onPress={pressSkipAd}
      >
        <View
          className="min-h-11 flex-row items-center justify-center gap-2 rounded-full px-4"
          style={{ backgroundColor: sheet.ink, flexShrink: 1 }}
        >
          <SFIcon
            name="forward.end.fill"
            size={16}
            color={sheet.top}
            fallback={SkipForward}
            filled
          />
          <Text
            className="shrink text-sm font-bold"
            style={{ color: sheet.top }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {SKIP_AD_LABEL}
          </Text>
        </View>
      </PressableScale>
      <PressableScale
        haptic={false}
        accessibilityRole="button"
        accessibilityLabel="Playing Next"
        accessibilityState={{ selected: queue }}
        onPress={() => {
          pick()
          onPanel(queue ? "art" : "queue")
        }}
      >
        <View
          className="size-11 items-center justify-center rounded-full"
          style={queue ? { backgroundColor: sheet.rest } : undefined}
        >
          <SFIcon
            name="list.bullet"
            size={23}
            color={queue ? sheet.ink : sheet.tint}
            fallback={List}
          />
        </View>
      </PressableScale>
    </View>
  )
}
