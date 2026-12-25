// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Menu as ThreeLines } from "lucide-react-native"
import { type ComponentProps, type ReactNode, useRef, useState } from "react"
import { ScrollView, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

import { useTone } from "@/apple-look/Tone"
import { dropPlace, moveShow } from "@/modules/podcasts/arrange"

import { SFIcon } from "./SFIcon"
import { usePageFrame } from "./usePageFrame"
import { closeOpenRow } from "./useSwipeRow"

/** An extra VoiceOver action on a row, besides Move up and Move down. */
export type RowAction = { name: string; label: string }

interface ListProps {
  ids: string[]
  /** The least height of a row. One with more words is as high as they are. */
  rowHeight: number
  onChange: (ids: string[]) => void
  /** The row's content, to the left of the drag handle. */
  renderContent: (id: string, index: number) => ReactNode
  /** What VoiceOver reads for a row. */
  label: (id: string, index: number, count: number) => string
  /** The same for every row, or each row's own. */
  actions?: RowAction[] | ((id: string) => RowAction[])
  onAction?: (id: string, name: string) => void
  /** Shown above the rows, inside the scroll view, so a large title can shrink. */
  header?: ReactNode
  /** Shown below the rows, inside the scroll view. */
  footer?: ReactNode
  /** Called when a row is let go after it was moved to a new place. */
  onDrop?: () => void
  /**
   * Draws the list on its surroundings (transparent, no card colour) with these colours for
   * the row separators and the grip, as the player's queue does on the sheet. Without it the
   * list uses the theme's colours.
   */
  onSheet?: { line: string; grip: string } | undefined
  /**
   * Starts the line under a row this far in (where the words start), as in Apple's lists, in place
   * of under the whole row.
   */
  separatorInset?: number
  /** The header and the footer go from side to side and keep clear of the edges by themselves. */
  wide?: boolean
  /** For the scroll view, for example what keeps its place (`ref`, `onScroll`, `contentOffset`). */
  scroll?: Partial<ComponentProps<typeof ScrollView>>
}

/**
 * A list whose rows are dragged by their handle (or moved with VoiceOver's Move up and Move
 * down), shared by the arrange screen and Up Next. The dragged row's new place is kept here
 * while the finger is down, so a late change from the caller cannot put an older order back.
 * The new order is reported once through `onChange` when the row is let go; the caller keeps
 * the order.
 */
export function DragList({
  ids,
  rowHeight,
  onChange,
  renderContent,
  label,
  actions = [],
  onAction,
  header,
  footer,
  onDrop,
  onSheet,
  separatorInset,
  wide = false,
  scroll,
}: ListProps) {
  const { left, right } = usePageFrame()
  // On a sheet the list stands in a column that has its sides already.
  const sides = onSheet ? null : { paddingLeft: left, paddingRight: right }
  // How high each row is drawn: its words decide that, so nothing can work it out beforehand.
  const heights = useRef(new Map<string, number>())
  // The row being dragged, where it started among rows of which height, and how far the finger has
  // moved.
  const [dragging, setDragging] = useState<string | null>(null)
  const start = useRef<{ index: number; heights: number[] }>({
    index: 0,
    heights: [],
  })
  const moved = useRef(false)
  const translation = useSharedValue(0)
  const latest = useRef(ids)
  latest.current = ids
  // The order while a row is dragged, and how far that row's place is from its first one; null
  // otherwise, when the caller's order is shown.
  const [drag, setDrag] = useState<{ ids: string[]; moved: number } | null>(
    null,
  )
  const dragged = useRef<string[] | null>(null)
  const shown = drag?.ids ?? ids

  function begin(id: string) {
    const index = latest.current.indexOf(id)
    if (index < 0) return
    start.current = {
      index,
      heights: latest.current.map(
        (one) => heights.current.get(one) ?? rowHeight,
      ),
    }
    moved.current = false
    dragged.current = [...latest.current]
    setDrag({ ids: dragged.current, moved: 0 })
    setDragging(id)
  }

  function over(id: string, distance: number) {
    const order = dragged.current
    if (order === null) return
    const from = order.indexOf(id)
    if (from < 0) return
    const to = dropPlace(start.current.index, distance, start.current.heights)
    if (from !== to.index) {
      moved.current = true
      dragged.current = moveShow(order, from, to.index)
      setDrag({ ids: dragged.current, moved: to.moved })
    }
  }

  function end() {
    if (moved.current && dragged.current !== null) {
      onChange(dragged.current)
      onDrop?.()
    }
    moved.current = false
    dragged.current = null
    setDrag(null)
    setDragging(null)
    translation.set(0)
  }

  function step(id: string, by: number) {
    const from = latest.current.indexOf(id)
    onChange(moveShow(latest.current, from, from + by))
  }

  const beside = (part: ReactNode) =>
    wide || !part ? part : <View style={sides}>{part}</View>

  return (
    <ScrollView
      {...scroll}
      className={onSheet ? "flex-1" : "bg-background flex-1"}
      scrollEnabled={dragging === null}
      onScrollBeginDrag={closeOpenRow}
      contentContainerClassName={onSheet ? "pb-6" : ""}
      contentInsetAdjustmentBehavior="automatic"
    >
      {beside(header)}
      {/* One view of its own around the rows. A list that keeps its place holds what is first on the
          glass where it is: a row that gave way to the dragged one took the whole page along. */}
      <View collapsable={false}>
        {shown.map((id, index) => (
          <DragRow
            key={id}
            index={index}
            least={rowHeight}
            label={label(id, index, shown.length)}
            actions={typeof actions === "function" ? actions(id) : actions}
            dragging={dragging === id}
            shift={drag?.moved ?? 0}
            translation={translation}
            onHeight={(height) => heights.current.set(id, height)}
            onBegin={() => begin(id)}
            onOver={(distance) => over(id, distance)}
            onEnd={end}
            onStep={(by) => step(id, by)}
            onAction={(name) => onAction?.(id, name)}
            onSheet={onSheet}
            sides={sides}
            last={index === shown.length - 1}
            separatorInset={separatorInset ?? 0}
          >
            {renderContent(id, index)}
          </DragRow>
        ))}
      </View>
      {beside(footer)}
    </ScrollView>
  )
}

interface RowProps {
  children: ReactNode
  index: number
  least: number
  label: string
  actions: RowAction[]
  dragging: boolean
  /** How far the row's place has moved from where the drag began, so it can stay under the finger. */
  shift: number
  translation: SharedValue<number>
  onHeight: (height: number) => void
  onBegin: () => void
  onOver: (distance: number) => void
  onEnd: () => void
  onStep: (by: number) => void
  onAction: (name: string) => void
  onSheet?: { line: string; grip: string } | undefined
  /** What the page keeps free beside the row. */
  sides: { paddingLeft: number; paddingRight: number } | null
  /** The last row has no line under it. */
  last: boolean
  separatorInset: number
}

function DragRow({
  children,
  least,
  label,
  actions,
  dragging,
  shift,
  translation,
  onHeight,
  onBegin,
  onOver,
  onEnd,
  onStep,
  onAction,
  onSheet,
  sides,
  last,
  separatorInset,
}: RowProps) {
  const tone = useTone()
  const pan = Gesture.Pan()
    .onBegin(() => {
      "worklet"
      scheduleOnRN(onBegin)
    })
    .onUpdate((event) => {
      "worklet"
      translation.set(event.translationY)
      scheduleOnRN(onOver, event.translationY)
    })
    .onFinalize(() => {
      "worklet"
      scheduleOnRN(onEnd)
    })

  const style = useAnimatedStyle(() =>
    dragging
      ? { transform: [{ translateY: translation.get() - shift }], zIndex: 2 }
      : { transform: [{ translateY: 0 }], zIndex: 0 },
  )

  return (
    <Animated.View
      className={`flex-row items-center ${dragging ? "shadow-lg" : ""}`}
      onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
      style={[
        { minHeight: least },
        sides,
        // A row that is moved lies over the others.
        dragging && !onSheet ? { backgroundColor: tone.card } : null,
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
      <View className="flex-1">{children}</View>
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
      {last || dragging ? null : (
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
