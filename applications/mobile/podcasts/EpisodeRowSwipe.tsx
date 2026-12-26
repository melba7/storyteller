// LOFI-FORK: the podcasts section's screens (see FORK.md).
import {
  ArrowDownToLine,
  CircleMinus,
  ListStart,
  type LucideIcon,
  SquareCheck,
  SquareMinus,
  Trash2,
  X,
} from "lucide-react-native"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { Pressable, View } from "react-native"
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable"
import Animated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"
import { type SFSymbol } from "sf-symbols-typescript"
import { useCSSVariable } from "uniwind"

import { useTone } from "@/apple-look/Tone"
import { OwnSwipeView } from "@/modules/podcasts/ownSwipeView"
import {
  type RowSwipeAction,
  SWIPE_BUTTON,
  SWIPE_BUTTON_WIDTH,
  type SwipeSide,
  fullChanged,
  swipedSide,
} from "@/modules/podcasts/rowSwipe"

import { SFIcon } from "./SFIcon"
import { pick } from "./haptics"
import { useSideLook, useSwipeRow } from "./useSwipeRow"

/** Sideways movement before a row follows the finger, so that scrolling a list stays easy. */
const DRAG_OFFSET = 15

const BUTTON_GAP = SWIPE_BUTTON_WIDTH - SWIPE_BUTTON

/** Where SF Symbols don't exist. */
const FALLBACKS: Record<string, LucideIcon> = {
  "text.line.first.and.arrowtriangle.forward": ListStart,
  "rectangle.badge.checkmark": SquareCheck,
  "rectangle.badge.minus": SquareMinus,
  "arrow.down.circle": ArrowDownToLine,
  "xmark.circle": X,
  trash: Trash2,
}

/**
 * The round button beside a pulled row. It grows with the pull, so it always ends just beside the
 * row. The space it asks for stays the button's own, because that is where the row stops when it
 * opens.
 */
function SwipeButton({
  action,
  translation,
  rowWidth,
  onFull,
  onPress,
}: {
  action: RowSwipeAction
  translation: SharedValue<number>
  rowWidth: SharedValue<number>
  /** The row was pulled far enough to do it on letting go (or no longer is). */
  onFull: (side: SwipeSide, full: boolean) => void
  onPress: () => void
}) {
  const { side } = action
  const tone = useTone()
  const [main, danger] = useCSSVariable([
    "--color-primary-fill",
    "--color-destructive",
  ]) as string[]
  // Play Next and Download are what one swipes for most; a red one takes something away.
  const [fill, ink] = action.destructive
    ? [danger, "#ffffff"]
    : side === "right"
      ? [main, "#ffffff"]
      : [tone.pill, tone.ink]
  const look = useAnimatedStyle(() => ({
    width: Math.max(SWIPE_BUTTON, Math.abs(translation.get()) - BUTTON_GAP),
  }))
  // The button for a pull to the right lies at the left.
  const sideLook = useSideLook(side === "right" ? "left" : "right", translation)
  useAnimatedReaction(
    () => swipedSide(translation.get(), rowWidth.get()) === side,
    (full, before) => {
      if (fullChanged(full, before)) scheduleOnRN(onFull, side, full)
    },
  )
  return (
    <Animated.View
      className="justify-center"
      style={[{ width: SWIPE_BUTTON_WIDTH }, sideLook]}
      // VoiceOver has these as actions of the row itself.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        className="absolute rounded-full"
        style={[
          { height: SWIPE_BUTTON, backgroundColor: fill },
          side === "right" ? { left: 0 } : { right: 0 },
          look,
        ]}
      >
        <Pressable
          className={`h-full items-center justify-center active:opacity-60 ${side === "right" ? "" : "self-end"}`}
          style={{ width: SWIPE_BUTTON }}
          onPress={onPress}
        >
          <SFIcon
            name={action.icon as SFSymbol}
            size={20}
            color={ink}
            fallback={FALLBACKS[action.icon] ?? CircleMinus}
          />
        </Pressable>
      </Animated.View>
    </Animated.View>
  )
}

/** The menu that opens when the row is held. */
export type RowHold = {
  /** Its entries as JSON (`layoutEntries`). */
  entries: string
  /** With the entry's id, or "open" for a tap on the lifted row. */
  onSelect: (id: string) => void
}

/**
 * Makes a row swipe: right and left for the first two entries of its menu (`rowActions`), and opens
 * that menu when the row is held. A short swipe opens the button, a swipe past the middle of the
 * row does it at once (with a tick when it is far enough). Only one row is open at a time.
 *
 * The buttons are drawn when a row is first pulled: a long list would mount them for nothing.
 */
export function EpisodeRowSwipe({
  actions,
  enabled,
  onAction,
  hold,
  children,
}: {
  actions: readonly RowSwipeAction[]
  /** Off while the list picks episodes. */
  enabled: boolean
  onAction: (action: RowSwipeAction) => void
  hold?: RowHold | undefined
  children: ReactNode
}) {
  const { ref, close, opened, closed } = useSwipeRow()
  const { card } = useTone()
  const full = useRef<SwipeSide | null>(null)
  const rowWidth = useSharedValue(0)
  const [pulled, setPulled] = useState(false)

  useEffect(() => {
    if (!enabled) close()
  }, [enabled, close])

  function onFull(side: SwipeSide, isFull: boolean) {
    if (isFull) pick()
    full.current = isFull ? side : null
  }

  const actionOf = (side: SwipeSide) => actions.find((one) => one.side === side)

  function act(side: SwipeSide) {
    full.current = null
    close()
    const action = actionOf(side)
    if (action) onAction(action)
  }

  function button(side: SwipeSide, translation: SharedValue<number>) {
    const action = actionOf(side)
    if (!action) return null
    if (!pulled) return <View style={{ width: SWIPE_BUTTON_WIDTH }} />
    return (
      <SwipeButton
        action={action}
        translation={translation}
        rowWidth={rowWidth}
        onFull={onFull}
        onPress={() => {
          pick()
          act(side)
        }}
      />
    )
  }

  return (
    <OwnSwipeView
      swipes={enabled}
      onLayout={(event) => rowWidth.set(event.nativeEvent.layout.width)}
      {...(hold
        ? {
            hold: hold.entries,
            holdGround: card,
            // Without the line under the row.
            holdOver: -1,
            onHold: (event) => hold.onSelect(event.nativeEvent.id),
          }
        : {})}
    >
      <Swipeable
        ref={ref}
        enabled={enabled}
        dragOffsetFromLeft={DRAG_OFFSET}
        dragOffsetFromRight={-DRAG_OFFSET}
        overshootLeft={actionOf("right") !== undefined}
        overshootRight={actionOf("left") !== undefined}
        // A pulled row goes on to the edge of the list, as iOS's own do.
        containerStyle={{ overflow: "visible" }}
        renderLeftActions={(_progress, translation) =>
          button("right", translation)
        }
        renderRightActions={(_progress, translation) =>
          button("left", translation)
        }
        onSwipeableOpenStartDrag={() => setPulled(true)}
        onSwipeableWillOpen={() => {
          // A quick flick can open the row before its pull was told. Its button is drawn all the same.
          setPulled(true)
          // First, so that another row's button goes also when this row is not to stay open.
          opened()
          if (full.current !== null) act(full.current)
        }}
        onSwipeableWillClose={closed}
      >
        {children}
      </Swipeable>
    </OwnSwipeView>
  )
}
