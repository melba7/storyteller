// LOFI-FORK: a row that is dragged by its handle (see FORK.md).
import { Menu as ThreeLines } from "lucide-react-native"
import { type ReactNode, useRef, useState } from "react"
import { View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

import { useTone } from "@/apple-look/Tone"
import { MOVE } from "@/apple-look/look"

import { SFIcon } from "./SFIcon"
import { type DragHold } from "./useDragOrder"

/** An extra VoiceOver action on a row, besides Move up and Move down. */
export type RowAction = { name: string; label: string }

/** How a row gives way and comes to its place. With Reduce Motion it is simply there. */
const SLIDE = { duration: MOVE.quick }

interface RowProps {
  id: string
  children: ReactNode
  hold: DragHold
  /** Where the row's offset rests: it is drawn so much higher (see useDragOrder.ts). */
  rest: number
  /** It lies over the others: under the finger, or on its way back among them. */
  lifted: boolean
  /** The least height of the row. One with more words is as high as they are. */
  least: number
  label: string
  actions: RowAction[]
  onHeight: (height: number) => void
  onStep: (by: number) => void
  onAction: (name: string) => void
  /** The colours on a sheet, see `DragList`. */
  onSheet: { line: string; grip: string } | undefined
  /** What the page keeps free beside the row. */
  sides: { paddingLeft: number; paddingRight: number } | null
  /** The last row has no line under it. */
  last: boolean
  separatorInset: number
}

/** A row of `DragList` with its handle and the line under it. */
export function DragRow({
  id,
  children,
  hold,
  rest,
  lifted,
  least,
  label,
  actions,
  onHeight,
  onStep,
  onAction,
  onSheet,
  sides,
  last,
  separatorInset,
}: RowProps) {
  const tone = useTone()
  const { hand, goals, take, move, letGo } = hold
  const offset = useSharedValue(rest)

  // It counts from where the finger came down on the glass. What iOS calls the way of a drag begins
  // only where it took the finger for one, and a quick finger was far by then. Made once, so that
  // it is not set up anew when the row is lifted.
  const [pan] = useState(() => {
    const follow = (finger: number) => {
      "worklet"
      const held = hand.get()
      if (held?.id !== id) return
      const at = held.grip + finger
      offset.set(at)
      move(at)
    }
    return (
      Gesture.Pan()
        .maxPointers(1)
        .minDistance(0)
        .onBegin((event) => {
          "worklet"
          const at = offset.get()
          // Setting it ends a move that was still under way.
          if (take(id, at, event.absoluteY)) offset.set(at)
        })
        .onUpdate((event) => {
          "worklet"
          follow(event.absoluteY)
        })
        // A quick finger can be gone before a busy app has seen it move: then this is all it hears.
        .onEnd((event, done) => {
          "worklet"
          if (done) follow(event.absoluteY)
        })
        .onFinalize(() => {
          "worklet"
          if (hand.get()?.id !== id) return
          letGo(offset.get())
          offset.set(withTiming(goals.get()[id] ?? 0, SLIDE))
        })
    )
  })

  useAnimatedReaction(
    () => goals.get()[id] ?? 0,
    (goal, before) => {
      if (goal === (before ?? offset.get()) || hand.get()?.id === id) return
      offset.set(withTiming(goal, SLIDE))
    },
  )
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.get() }],
  }))

  return (
    <Animated.View
      className={`flex-row items-center ${lifted ? "shadow-lg" : ""}`}
      onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
      style={[
        { minHeight: least, top: -rest, zIndex: lifted ? 2 : 0 },
        sides,
        // A row that is moved lies over the others.
        lifted ? { backgroundColor: onSheet ? onSheet.line : tone.card } : null,
        style,
      ]}
      accessible
      accessibilityLabel={label}
      accessibilityActions={[
        { name: "decrement", label: "Move up" },
        { name: "increment", label: "Move down" },
        ...actions,
      ]}
      onAccessibilityAction={(event) => {
        const name = event.nativeEvent.actionName
        if (name === "decrement") onStep(-1)
        else if (name === "increment") onStep(1)
        else onAction(name)
      }}
    >
      <View className="flex-1">
        <Kept>{children}</Kept>
      </View>
      <GestureDetector gesture={pan}>
        <View
          className="-mr-3 size-11 items-center justify-center"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <SFIcon
            name="line.3.horizontal"
            size={17}
            color={onSheet ? onSheet.grip : tone.quiet}
            fallback={ThreeLines}
          />
        </View>
      </GestureDetector>
      {last || lifted ? null : (
        <View
          pointerEvents="none"
          className="absolute bottom-0 h-px"
          style={{
            left: (sides?.paddingLeft ?? 0) + separatorInset,
            right: sides?.paddingRight ?? 0,
            backgroundColor: onSheet ? onSheet.line : tone.line,
          }}
        />
      )}
    </Animated.View>
  )
}

/** A row that leaves the caller's list while a finger is down looks as it did until that is gone. */
function Kept({ children }: { children: ReactNode }) {
  const last = useRef(children)
  if (children) last.current = children
  return last.current
}
