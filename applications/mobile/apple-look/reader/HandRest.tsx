// LOFI-FORK: the empty part under the page of an open phone held upright (see
// docs/POLISH-DESIGN.md, FORK.md).
import { useEffect, useState } from "react"
import { type GestureResponderEvent, View } from "react-native"

import { restWatch } from "./restWatch"

const fingersOf = ({ nativeEvent }: GestureResponderEvent) =>
  nativeEvent.changedTouches.map(({ identifier }) => String(identifier))

/**
 * The hand holds the phone here. A tap or a swipe does nothing, so that nothing happens by accident.
 * A hand that rests puts the bars away, and the words get their room.
 */
export function HandRest({
  height,
  onRest,
}: {
  height: number
  onRest: () => void
}) {
  const [watch] = useState(restWatch)
  useEffect(() => watch.stop, [watch])
  const onEnd = (event: GestureResponderEvent) => {
    watch.up(fingersOf(event))
  }
  return (
    <View
      className="absolute inset-x-0 bottom-0"
      style={{ height }}
      onTouchStart={(event) => {
        watch.down(fingersOf(event), onRest)
      }}
      onTouchEnd={onEnd}
      onTouchCancel={onEnd}
    />
  )
}
