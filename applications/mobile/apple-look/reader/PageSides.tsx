// LOFI-FORK: the empty sides beside a book's page turn it too (see docs/POLISH-DESIGN.md, FORK.md).
import { View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import { useSharedValue } from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

import { sideSwipe } from "./sideSwipe"

/** A finger that goes further is no tap: gesture-handler itself knows no such limit. */
const TAP_REACH = 10

interface Turns {
  onBack: () => void
  onNext: () => void
}

/**
 * On an open iPhone Duo the words keep as much room at both sides as the strip takes, and there the
 * thumbs are. A tap on a side turns the page as it does at the edge of the words, and so does a swipe
 * that begins there. The buttons in the strip lie over it.
 */
export function PageSides({
  left,
  right,
  ...turns
}: Turns & { left: number; right: number }) {
  return (
    <>
      <Side at="left" width={left} onTap={turns.onBack} {...turns} />
      <Side at="right" width={right} onTap={turns.onNext} {...turns} />
    </>
  )
}

function Side({
  at,
  width,
  onTap,
  onBack,
  onNext,
}: Turns & { at: "left" | "right"; width: number; onTap: () => void }) {
  const tap = Gesture.Tap()
    .maxDistance(TAP_REACH)
    .onEnd(() => {
      "worklet"
      scheduleOnRN(onTap)
    })
  const from = useSharedValue(0)
  const swipe = sideSwipe({ from, onBack, onNext })
  return (
    <GestureDetector gesture={Gesture.Race(swipe, tap)}>
      <View className="absolute top-0 bottom-0" style={{ [at]: 0, width }} />
    </GestureDetector>
  )
}
