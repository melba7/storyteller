// LOFI-FORK: the still shapes of a player that is being loaded (see FORK.md).
import { View } from "react-native"

import { RADIUS } from "@/apple-look/look"

import { usePlayerColors, usePlayerSpot } from "./PlayerGround"
import { PlacedRow } from "./PlayerTransport"
import { pillColor } from "./playerColors"
import { ROW, transportPlaces } from "./playerPlan"

/** For the frame's `picture` while nothing is known. */
export function PictureShape({
  width,
  height,
}: {
  width: number
  height: number
}) {
  const colors = usePlayerColors()
  return (
    <View
      style={{
        width,
        height,
        borderRadius: RADIUS.picture,
        backgroundColor: pillColor(colors),
      }}
    />
  )
}

/** For `track`: the empty track without its times. */
export function TrackShape() {
  const colors = usePlayerColors()
  return (
    <View
      className="justify-start"
      style={{ height: ROW.track + ROW.times - ROW.timesOver }}
    >
      <View
        className="h-[7px] rounded-full"
        style={{ marginTop: ROW.track / 2 - 3.5, backgroundColor: colors.rest }}
      />
    </View>
  )
}

/** For `transport`: five quiet discs where the buttons will stand. */
export function TransportShape() {
  const colors = usePlayerColors()
  const { width } = usePlayerSpot()
  return (
    <PlacedRow places={transportPlaces(width)} height={ROW.buttons}>
      {SIZES.map((size, index) => (
        <View
          key={index}
          className="rounded-full"
          style={{
            width: size,
            height: size,
            backgroundColor: pillColor(colors),
          }}
        />
      ))}
    </PlacedRow>
  )
}

const SIZES = [24, 30, 38, 30, 24]
