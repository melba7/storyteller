// LOFI-FORK: a settings row that is swiped to the left to delete what it stands for (see FORK.md).
import { Trash2 } from "lucide-react-native"
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable"

import { SFIcon } from "@/podcasts/SFIcon"

export function SwipeAway({
  label,
  enabled = true,
  onDelete,
  children,
}: {
  /** What VoiceOver reads on the red button. */
  label: string
  enabled?: boolean
  onDelete: () => void
  children: ReactNode
}) {
  return (
    <Swipeable
      enabled={enabled}
      overshootRight={false}
      renderRightActions={() => (
        <Pressable
          className="bg-destructive w-20 items-center justify-center active:opacity-70"
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onDelete}
        >
          <SFIcon name="trash" fallback={Trash2} size={20} color="#ffffff" />
        </Pressable>
      )}
    >
      <View className="bg-sheet-group">{children}</View>
    </Swipeable>
  )
}
