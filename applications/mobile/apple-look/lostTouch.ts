// LOFI-FORK: a button lets go when the finger does, whatever its picture does meanwhile (see
// FORK.md).
//
// React Native 0.88.0 passes a touch on only while the view under the finger is still there. That
// view is often the picture in a button, and such a picture changes by itself: a download ends, an
// episode starts to play. The button then never heard that the finger was gone. It stayed pressed,
// and the next tap anywhere set it off. React Native passes these touches on from 0.88.2, and this
// file does it until the app has that version.
import reactNative from "react-native/react-private-interface"

import { letRest } from "./restingFinger"

const { RawEventEmitter } = reactNative
/** A finger that only holds the phone is left out, whichever way a touch comes. */
const tell = letRest(reactNative.dispatchNativeEvent)

const TOUCHES = [
  "topTouchStart",
  "topTouchMove",
  "topTouchEnd",
  "topTouchCancel",
]

/** The touch that React Native has told of and not passed on yet. */
let waiting: { eventName: string; nativeEvent: object } | null = null

/** With a view of nobody's, so only the button that is pressed hears of it. */
function passOn() {
  const lost = waiting
  waiting = null
  if (lost) tell(new EventTarget(), lost.eventName, lost.nativeEvent)
}

Object.defineProperty(reactNative, "dispatchNativeEvent", {
  value: ((view, type, nativeEvent) => {
    if (nativeEvent === waiting?.nativeEvent) waiting = null
    tell(view, type, nativeEvent)
  }) satisfies typeof tell,
})

for (const type of TOUCHES) {
  // React Native tells of every touch here, and passes it on right after that, or never.
  RawEventEmitter.addListener(type, (event) => {
    passOn()
    waiting = event
    queueMicrotask(passOn)
  })
}
