// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useWindowDimensions } from "react-native"

/**
 * True when the phone's text is so large that a row's title has no room for its words beside a
 * wide button. The button then goes below the title, as iOS does it at its accessibility sizes.
 */
export function useBigWords(): boolean {
  return useWindowDimensions().fontScale > 1.3
}
