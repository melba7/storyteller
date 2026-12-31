// LOFI-FORK: a hand that rests on the glass holds no button back (see FORK.md).
//
// In React Native only one view at a time answers the fingers, and a press counts once no finger at
// all is left. So a thumb that held the phone somewhere on the page made every button deaf: Back,
// Play, even the lock. Here a finger that has stayed longer than a tap is let go of when another one
// comes down, and React Native hears only of that one from then on.
import { RESTS_MS } from "./reader/restWatch"

/** `dispatchNativeEvent` of React Native, which tells the views of a touch. */
export type Tell = (view: EventTarget, type: string, event: object) => void

interface Touch {
  identifier: number
  /** When it came to where it is, in milliseconds. */
  timestamp: number
}

interface TouchEvent extends Touch {
  /** All fingers that are on the glass now. */
  touches: Touch[]
  /** Those of them that are on the same view. */
  targetTouches: Touch[]
  /** Those that this event is about. The event has the place and the time of the first one, too. */
  changedTouches: Touch[]
}

/** Tells the same as `tell`, without the fingers that only hold the phone. */
export function letRest(tell: Tell): Tell {
  const down = new Map<number, { view: EventTarget; since: number }>()
  const resting = new Set<number>()
  const awake = (touches: Touch[]) =>
    touches.filter(({ identifier }) => !resting.has(identifier))
  const forget = ({ changedTouches }: TouchEvent) => {
    for (const { identifier } of changedTouches) {
      resting.delete(identifier)
      down.delete(identifier)
    }
  }

  function letGo({ touches, timestamp }: TouchEvent) {
    for (const touch of awake(touches)) {
      const finger = down.get(touch.identifier)
      if (!finger || timestamp - finger.since < RESTS_MS) continue
      resting.add(touch.identifier)
      tell(finger.view, "topTouchCancel", {
        ...touch,
        touches: awake(touches),
        targetTouches: [],
        changedTouches: [touch],
      } satisfies TouchEvent)
    }
  }

  return (view, type, event) => {
    if (!isTouch(event)) {
      tell(view, type, event)
      return
    }
    if (type === "topTouchStart") {
      forget(event)
      letGo(event)
      for (const { identifier, timestamp } of event.changedTouches)
        down.set(identifier, { view, since: timestamp })
    }
    const heard = resting.size === 0 ? event : withoutResting(event)
    if (type === "topTouchEnd" || type === "topTouchCancel") forget(event)
    if (heard) tell(view, type, heard)
  }

  /** Nothing is left of an event that is only about resting fingers. */
  function withoutResting(event: TouchEvent): TouchEvent | null {
    const changedTouches = awake(event.changedTouches)
    const [first] = changedTouches
    return first
      ? {
          ...event,
          ...first,
          changedTouches,
          touches: awake(event.touches),
          targetTouches: awake(event.targetTouches),
        }
      : null
  }
}

function isTouch(event: object): event is TouchEvent {
  return "changedTouches" in event
}
