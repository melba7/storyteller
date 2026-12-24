// LOFI-FORK: the strip on top of a colour picker (see FORK.md).
import { useWindowDimensions } from "react-native"
import { Preview } from "reanimated-color-picker"

/**
 * The old and the new colour with their codes. The strip is 25 pt high, so its words grow only a
 * little with the phone's text size; the code stands in the field below in full size.
 */
export function ColorPreview() {
  const { fontScale } = useWindowDimensions()
  return (
    <Preview textStyle={{ fontSize: 14 * Math.min(1, 1.25 / fontScale) }} />
  )
}
