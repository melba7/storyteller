// LOFI-FORK: the Apple Podcasts look for the Books side (see FORK.md).
import { useHeaderHeight } from "expo-router/react-navigation"
import { useState } from "react"
import { useWindowDimensions } from "react-native"

import { useWhenSeen } from "./useWhenSeen"

/**
 * How high the bar is with its large title open. That is how far above its first row a list
 * starts: iOS counts a list's offset from the row, so offset 0 puts the row under the bar.
 */
export function useLargeBarHeight(): number {
  const height = useHeaderHeight()
  const { width } = useWhenSeen(useWindowDimensions())
  const [largest, setLargest] = useState({ height, width })
  if (width !== largest.width || height > largest.height) {
    setLargest({ height, width })
  }
  return largest.height
}
