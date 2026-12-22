// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useRouter } from "expo-router"
import { MessageSquareQuote, SkipForward } from "lucide-react-native"
import { useLayoutEffect, useState } from "react"
import { View, useWindowDimensions } from "react-native"

import { PlayerChip } from "@/apple-look/PlayerChip"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import {
  chipRest,
  chipRowSides,
  speedChip,
  transcriptChip,
} from "@/modules/podcasts/playerLook"
import {
  SKIP_AD_ACCESSIBILITY,
  SKIP_AD_LABEL,
} from "@/modules/podcasts/skipAdLook"
import { openTranscript } from "@/modules/podcasts/transcriptGate"

import { type PlayerPanel } from "./PlayerPages"
import { SleepTimerChip } from "./SleepTimerSheet"
import { SpeedSheet } from "./SpeedPanel"
import { useSheet, useShownPanel } from "./playerSheetContext"
import { pressSkipAd } from "./useMissedNote"

/**
 * The player's bottom row of chips: speed, sleep timer, Skip ad and the transcript, which opens
 * its own page over the whole screen. Skip ad, the one pressed in a hurry, has its colours
 * turned around.
 */
export function PlayerToolbar({
  panel,
}: {
  panel: PlayerPanel
  /** Not used here: the button that changes the panel is in the transport row. */
  onPanel: (panel: PlayerPanel) => void
}) {
  const sheet = useSheet()
  const router = useRouter()
  const rate = usePlayerValue((v) => v.rate)
  const [showSpeed, setShowSpeed] = useState(false)
  const [rowWidth, setRowWidth] = useState<number | null>(null)
  const sides = chipRowSides(rowWidth, useWindowDimensions().width)
  // The Playing Next button, in the row above, is lit while the queue shows.
  const { setShown } = useShownPanel()
  useLayoutEffect(() => setShown(panel), [panel, setShown])
  const colors = {
    ink: sheet.ink,
    rest: chipRest(sheet.ink),
    sheet: sheet.top,
  }
  return (
    <View
      className="w-full flex-row items-center gap-2"
      style={{ paddingLeft: sides.left, paddingRight: sides.right }}
      onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
    >
      <PlayerChip
        {...speedChip(rate)}
        {...colors}
        onPress={() => setShowSpeed(true)}
      />
      <SleepTimerChip {...colors} />
      {/* Lit by swapping its two colours, not with `on`: it is not a switch, and a screen
          reader must not call it selected. */}
      <PlayerChip
        label={SKIP_AD_LABEL}
        accessibilityLabel={SKIP_AD_ACCESSIBILITY}
        icon={{ name: "forward.end.fill", fallback: SkipForward }}
        ink={sheet.top}
        rest={sheet.ink}
        sheet={sheet.top}
        onPress={pressSkipAd}
      />
      <PlayerChip
        {...transcriptChip}
        {...colors}
        icon={{ name: "quote.bubble", fallback: MessageSquareQuote }}
        onPress={() => openTranscript(router)}
      />
      <SpeedSheet
        visible={showSpeed}
        onClose={() => setShowSpeed(false)}
        rate={rate}
        onChange={(next) => void player.setRate(next)}
      />
    </View>
  )
}
