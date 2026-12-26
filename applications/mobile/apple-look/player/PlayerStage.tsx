// LOFI-FORK: what both players stand on: the ground in the cover's colours, Close and "…" (see
// FORK.md).
import { StatusBar } from "expo-status-bar"
import { type ReactNode } from "react"
import { View } from "react-native"

import { At } from "./PlayerBlock"
import { PlayerGround, PlayerSpotProvider } from "./PlayerGround"
import { PullDown } from "./PullDown"
import { type PlayerColors, groundImage } from "./playerColors"
import { type LaidPlayer } from "./usePlayerPlan"

/** Close and "…" stand in the strip or in a corner, or Close is the grey bar at the top. */
export function PlayerStage({
  colors,
  laid: { window, plan, spot },
  close,
  menu,
  onClose,
  testID,
  children,
}: {
  colors: PlayerColors
  laid: Pick<LaidPlayer, "window" | "plan" | "spot">
  close: ReactNode
  /** Drawn here only where Close and "…" stand together. */
  menu?: ReactNode
  /** Leaves the page: after a pull downwards, and for VoiceOver's scrub. */
  onClose: () => void
  testID?: string | undefined
  children: ReactNode
}) {
  const { corner, grabber } = plan
  return (
    <PullDown onClose={onClose}>
      <StatusBar style="light" />
      <PlayerGround colors={colors}>
        <PlayerSpotProvider value={spot}>
          <View
            testID={testID}
            className="flex-1"
            style={{
              backgroundColor: colors.bottom,
              backgroundImage: groundImage(colors),
            }}
          >
            {children}
            {corner ? (
              <>
                <At x={corner.x} y={corner.close}>
                  {close}
                </At>
                {corner.menu !== null && menu ? (
                  <At x={corner.x} y={corner.menu}>
                    {menu}
                  </At>
                ) : null}
              </>
            ) : grabber !== null ? (
              <At x={window.width / 2} y={grabber}>
                {close}
              </At>
            ) : null}
          </View>
        </PlayerSpotProvider>
      </PlayerGround>
    </PullDown>
  )
}
