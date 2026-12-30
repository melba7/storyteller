// LOFI-FORK: something on the bookcase that a tap opens and holding picks up (see docs/PLAN.md BS3,
// FORK.md).
import { type ReactNode, useMemo, useRef } from "react"
import { type AccessibilityActionEvent, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import { scheduleOnRN } from "react-native-worklets"

/** How long a finger rests before the book comes up, as long as iOS's own lists wait. */
export const HOLD_MS = 300

export interface DragHandlers {
  /** Picked up, with the finger where it is on the screen and in the thing itself. */
  onBegin: (id: string, x: number, y: number, inX: number, inY: number) => void
  onOver: (x: number, y: number) => void
  onEnd: () => void
}

export function DragItem({
  id,
  handlers,
  onTap,
  label,
  actions,
  onAction,
  children,
}: {
  id: string
  handlers: DragHandlers
  onTap?: (() => void) | undefined
  label: string
  /** VoiceOver's "Move to" entries, which move it without a drag. */
  actions: { name: string; label: string }[]
  onAction: (name: string) => void
  children: ReactNode
}) {
  // The gesture is made once: one made again while a finger carries the book would let it fall.
  const latest = useRef({ handlers, onTap })
  latest.current = { handlers, onTap }
  const hasTap = onTap !== undefined
  const gesture = useMemo(() => {
    const onBegin: DragHandlers["onBegin"] = (...args) =>
      latest.current.handlers.onBegin(...args)
    const onOver: DragHandlers["onOver"] = (...args) =>
      latest.current.handlers.onOver(...args)
    const onEnd = () => latest.current.handlers.onEnd()
    const tapped = () => latest.current.onTap?.()
    const pan = Gesture.Pan()
      .activateAfterLongPress(HOLD_MS)
      .onStart((event) => {
        "worklet"
        scheduleOnRN(
          onBegin,
          id,
          event.absoluteX,
          event.absoluteY,
          event.x,
          event.y,
        )
      })
      .onUpdate((event) => {
        "worklet"
        scheduleOnRN(onOver, event.absoluteX, event.absoluteY)
      })
      .onFinalize(() => {
        "worklet"
        scheduleOnRN(onEnd)
      })
    if (!hasTap) return pan
    const tap = Gesture.Tap()
      .maxDuration(HOLD_MS)
      .onEnd((_event, success) => {
        "worklet"
        if (success) scheduleOnRN(tapped)
      })
    return Gesture.Exclusive(pan, tap)
  }, [id, hasTap])
  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole={onTap ? "link" : "image"}
        accessibilityLabel={label}
        accessibilityHint="Hold and drag to move it."
        accessibilityActions={actions}
        onAccessibilityAction={(event: AccessibilityActionEvent) => {
          if (event.nativeEvent.actionName === "activate") onTap?.()
          else onAction(event.nativeEvent.actionName)
        }}
      >
        {children}
      </View>
    </GestureDetector>
  )
}
