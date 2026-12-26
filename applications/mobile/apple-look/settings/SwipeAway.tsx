// LOFI-FORK: a row that is swiped to the left to delete what it stands for (see FORK.md).
import { Trash2 } from "lucide-react-native"
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable"

import { SFIcon } from "@/podcasts/SFIcon"

export function SwipeAway({
  label,
  enabled = true,
  ground = "bg-sheet-group",
  onDelete,
  children,
}: {
  /** What VoiceOver reads on the red button. */
  label: string
  /** Without the button the row still takes the finger, or its swipe would count as a tap. */
  enabled?: boolean
  /** The class of what the row stands on: a group of settings, or the sheet itself. */
  ground?: "bg-sheet-group" | "bg-sheet"
  onDelete: () => void
  children: ReactNode
}) {
  return (
    <Swipeable
      overshootRight={false}
      renderRightActions={() =>
        enabled ? (
          <Pressable
            className="bg-destructive w-20 items-center justify-center active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onDelete}
          >
            <SFIcon name="trash" fallback={Trash2} size={20} color="#ffffff" />
          </Pressable>
        ) : null
      }
    >
      <View className={ground}>{children}</View>
    </Swipeable>
  )
}
