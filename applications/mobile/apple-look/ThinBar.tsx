// LOFI-FORK: the thin line that shows how far into a book one is (see FORK.md).
import { View } from "react-native"

import { cn } from "@/lib/utils"

/**
 * `fraction` (0 to 1) of the line is filled. VoiceOver skips it: the words beside it say the
 * same. `track` and `fill` are colours, for a card in a cover's colour.
 */
export function ThinBar({
  fraction,
  track,
  fill,
  height = 3,
}: {
  fraction: number
  track?: string
  fill?: string
  height?: number
}) {
  const share = Math.min(1, Math.max(0, fraction || 0))
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn(
        "w-full overflow-hidden rounded-full",
        !track && "bg-border",
      )}
      style={[{ height }, track ? { backgroundColor: track } : null]}
    >
      <View
        className={cn("rounded-full", !fill && "bg-primary")}
        style={[
          { height, width: `${share * 100}%` },
          fill ? { backgroundColor: fill } : null,
        ]}
      />
    </View>
  )
}
