// LOFI-FORK: something on the bookcase that a tap opens and holding picks up (see docs/PLAN.md BS3,
// FORK.md).
import { type ReactNode, useMemo } from "react"
import { type AccessibilityActionEvent, View } from "react-native"
import { GestureDetector } from "react-native-gesture-handler"

import { type Carry, dragGesture } from "./dragGesture"

/** VoiceOver's "Move to" entries, which move a thing without a drag. */
export interface MoveTo {
  /** The shelf's id. */
  name: string
  label: string
}

const OPEN = { name: "activate", label: "Open" }

export function DragItem({
  id,
  carry,
  opens,
  label,
  moveTo,
  onMoveTo,
  children,
}: {
  id: string
  carry: Carry
  /** Whether a tap opens it. */
  opens: boolean
  label: string
  moveTo: readonly MoveTo[]
  onMoveTo: (id: string, shelf: string) => void
  children: ReactNode
}) {
  const gesture = useMemo(
    () => dragGesture(id, carry, opens),
    [id, carry, opens],
  )
  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole={opens ? "link" : "image"}
        accessibilityLabel={label}
        accessibilityHint="Hold and drag to move it."
        accessibilityActions={opens ? [OPEN, ...moveTo] : [...moveTo]}
        onAccessibilityAction={({ nativeEvent }: AccessibilityActionEvent) => {
          if (nativeEvent.actionName !== OPEN.name)
            onMoveTo(id, nativeEvent.actionName)
          else if (opens) carry.onTap(id, Date.now())
        }}
      >
        {children}
      </View>
    </GestureDetector>
  )
}
