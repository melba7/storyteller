// LOFI-FORK: the touches of something on the bookcase: a tap opens it, holding lifts it (see
// docs/PLAN.md BS3, FORK.md).
import { Gesture } from "react-native-gesture-handler"
import { type SharedValue } from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

/** How long a finger rests before the book comes up, as long as iOS's own lists wait. */
export const HOLD_MS = 300
/** A finger that goes further is no tap: gesture-handler itself knows no such limit. */
const TAP_REACH = 10

/** Where a finger took hold: on the screen, and in the thing itself. */
export interface Grip {
  x: number
  y: number
  inX: number
  inY: number
  /** How far the page was scrolled. */
  offset: number
}

/** The finger that carries something. It is the same object for as long as the bookcase stands. */
export interface Carry {
  /** What the finger holds. Every thing has touches of its own, so a second finger has to ask. */
  holds: SharedValue<string | null>
  /**
   * Where it is on the screen. Only the finger writes this, on the UI thread: a place that came back
   * by way of JavaScript was an old one, and the book then hung behind the finger.
   */
  x: SharedValue<number>
  y: SharedValue<number>
  /** How far the page is scrolled. */
  offset: SharedValue<number>
  onLift: (id: string, grip: Grip) => void
  onOver: (x: number, y: number, offset: number) => void
  /** `dropped` is false when iOS took the touch away: then nothing is moved. */
  onPutDown: (id: string, dropped: boolean) => void
  onTap: (id: string, at: number) => void
}

/**
 * Made once for each thing: a gesture made anew while a finger carries the book would let it fall.
 * `opens` says whether a tap leads anywhere.
 */
export function dragGesture(id: string, carry: Carry, opens: boolean) {
  const { holds, x, y, offset, onLift, onOver, onPutDown, onTap } = carry
  const pan = Gesture.Pan()
    .activateAfterLongPress(HOLD_MS)
    .onStart((event) => {
      "worklet"
      if (holds.get() !== null) return
      holds.set(id)
      x.set(event.absoluteX)
      y.set(event.absoluteY)
      scheduleOnRN(onLift, id, {
        x: event.absoluteX,
        y: event.absoluteY,
        inX: event.x,
        inY: event.y,
        offset: offset.get(),
      })
    })
    .onUpdate((event) => {
      "worklet"
      if (holds.get() !== id) return
      x.set(event.absoluteX)
      y.set(event.absoluteY)
      scheduleOnRN(onOver, event.absoluteX, event.absoluteY, offset.get())
    })
    .onFinalize((_event, dropped) => {
      "worklet"
      if (holds.get() !== id) return
      holds.set(null)
      scheduleOnRN(onPutDown, id, dropped)
    })
  if (!opens) return pan
  const tap = Gesture.Tap()
    .maxDuration(HOLD_MS)
    .maxDistance(TAP_REACH)
    .onEnd((_event, success) => {
      "worklet"
      if (success && holds.get() === null) scheduleOnRN(onTap, id, Date.now())
    })
  return Gesture.Exclusive(pan, tap)
}
