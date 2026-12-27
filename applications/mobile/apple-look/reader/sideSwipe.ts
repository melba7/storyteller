// LOFI-FORK: the swipe that begins beside a book's words and turns its page (see FORK.md).
import { Gesture } from "react-native-gesture-handler"
import { type SharedValue } from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

/**
 * `from` keeps where the finger came down, and the way counts from there. What iOS calls the way of
 * a drag begins where it took the finger for one. On a busy phone, as right after a book was opened,
 * a quick swipe is over by then: its way was 0, and the page turned back instead of on.
 */
export function sideSwipe({
  from,
  onBack,
  onNext,
}: {
  from: SharedValue<number>
  onBack: () => void
  onNext: () => void
}) {
  return Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-14, 14])
    .onBegin((event) => {
      "worklet"
      from.set(event.absoluteX)
    })
    .onEnd((event) => {
      "worklet"
      scheduleOnRN(event.absoluteX < from.get() ? onNext : onBack)
    })
}
