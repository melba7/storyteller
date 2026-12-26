// LOFI-FORK: the pull that closes a page over the whole glass (see FORK.md).
import { Gesture } from "react-native-gesture-handler"
import {
  type SharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

/** Pulled this far, or flung this fast, it goes. */
const FAR = 150
const FAST = 900
/** So far down a finger is taken for a pull. */
const START = 14
const BACK = { duration: 280, dampingRatio: 1 } as const

/**
 * `pulled` says how far the page is down, and `from` keeps where the finger began to pull it. The
 * way counts from there. What iOS calls the way of a drag begins only where it took the finger for
 * one, and a quick finger on a busy app, as right after the player opened, was far by then: most of
 * the pull was not counted, and the player stayed.
 */
export function pullGesture({
  pulled,
  from,
  height,
  onClose,
}: {
  pulled: SharedValue<number>
  from: SharedValue<number>
  height: number
  onClose: () => void
}) {
  return Gesture.Pan()
    .maxPointers(1)
    .activeOffsetY(START)
    .failOffsetY(-START)
    .failOffsetX([-18, 18])
    .onBegin((event) => {
      "worklet"
      from.set(event.absoluteY + START)
    })
    .onUpdate((event) => {
      "worklet"
      pulled.set(Math.max(0, event.absoluteY - from.get()))
    })
    .onEnd((event) => {
      "worklet"
      const way = event.absoluteY - from.get()
      if (way > FAR || (way > 24 && event.velocityY > FAST)) {
        pulled.set(withTiming(height, { duration: 260 }))
        scheduleOnRN(onClose)
      } else {
        pulled.set(withSpring(0, BACK))
      }
    })
    .onFinalize((_event, success) => {
      "worklet"
      if (!success) pulled.set(withSpring(0, BACK))
    })
}
