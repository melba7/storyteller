// LOFI-FORK: the empty sides beside a book's page turn it too (see docs/POLISH-DESIGN.md, FORK.md).
import { View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import { scheduleOnRN } from "react-native-worklets"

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
  const tap = Gesture.Tap().onEnd(() => {
    "worklet"
    scheduleOnRN(onTap)
  })
  const swipe = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-14, 14])
    .onEnd((event) => {
      "worklet"
      scheduleOnRN(event.translationX < 0 ? onNext : onBack)
    })
  return (
    <GestureDetector gesture={Gesture.Race(swipe, tap)}>
      <View className="absolute top-0 bottom-0" style={{ [at]: 0, width }} />
    </GestureDetector>
  )
}
