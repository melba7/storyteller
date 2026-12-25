// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useState } from "react"
import { type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"

const HELD = { minIndexForVisible: 0 } as const

/**
 * The props for a page that keeps what is in sight where it is when the phone is folded or
 * something new arrives above it. Not while it stands at its top (0 is where the content passes
 * under the transparent bar): there what is new must show first.
 */
export function useHeldPlace() {
  const [away, setAway] = useState(false)
  return {
    maintainVisibleContentPosition: away ? HELD : undefined,
    onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      const now = nativeEvent.contentOffset.y > 0
      if (now !== away) setAway(now)
    },
    scrollEventThrottle: 100,
  }
}
