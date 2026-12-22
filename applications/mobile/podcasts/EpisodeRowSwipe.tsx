// LOFI-FORK: the podcasts section's screens (see FORK.md).
import {
  ArrowUpToLine,
  Check,
  Circle,
  type LucideIcon,
} from "lucide-react-native"
import { type ReactNode, useCallback, useEffect, useRef } from "react"
import { Pressable, View } from "react-native"
import Swipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable"
import Animated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { OwnSwipeView } from "@/modules/podcasts/ownSwipeView"
import {
  type RowSwipeAction,
  SWIPE_BUTTON_WIDTH,
  type SwipeSide,
  createOpenRow,
  swipedSide,
} from "@/modules/podcasts/rowSwipe"

import { pick } from "./haptics"

/** The row whose button is out, over all the lists. */
const openRow = createOpenRow()

/** Sideways movement before a row follows the finger, so that scrolling a list stays easy. */
const DRAG_OFFSET = 15

const ICONS: Record<RowSwipeAction["title"], LucideIcon> = {
  "Play Next": ArrowUpToLine,
  Played: Check,
  Unplayed: Circle,
}

/**
 * The button behind a row. It is as wide as the row was pulled, so no gap shows between them. The
 * space it asks for stays the button's own, because that is where the row stops when it opens.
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
  const { name } = action
  const next = name === "next"
  const look = useAnimatedStyle(() => ({
    width: Math.max(SWIPE_BUTTON_WIDTH, Math.abs(translation.get())),
  }))
  useAnimatedReaction(
    () => swipedSide(translation.get(), rowWidth.get()) === name,
    (full, before) => {
      if (before !== null && full !== before) scheduleOnRN(onFull, name, full)
    },
  )
  return (
    <View
      style={{ width: SWIPE_BUTTON_WIDTH }}
      // VoiceOver has these as actions of the row itself.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        className={next ? "bg-primary" : "bg-secondary"}
        style={[
          { position: "absolute", top: 0, bottom: 0 },
          next ? { left: 0 } : { right: 0 },
          look,
        ]}
      >
        <Pressable
          className={`h-full w-20 items-center justify-center gap-1 px-1 active:opacity-70 ${next ? "" : "self-end"}`}
          onPress={onPress}
        >
          <Icon
            as={ICONS[action.title] ?? Check}
            size={20}
            className={
              next ? "text-primary-foreground" : "text-secondary-foreground"
            }
          />
          <Text
            className={`text-center text-xs font-semibold ${next ? "text-primary-foreground" : "text-secondary-foreground"}`}
            maxFontSizeMultiplier={1.5}
          >
            {action.title}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  )
}

/**
 * Makes an episode's row swipe: right for Play Next, left for its played mark. A short swipe
 * opens the button, a swipe past the middle of the row does it at once (with a tick when it is far
 * enough). Only one row is open at a time.
 */
export function EpisodeRowSwipe({
  actions,
  enabled,
  onAction,
  children,
}: {
  actions: readonly RowSwipeAction[]
  /** Off while the list picks episodes. */
  enabled: boolean
  onAction: (side: SwipeSide) => void
  children: ReactNode
}) {
  const swipe = useRef<SwipeableMethods>(null)
  const full = useRef<SwipeSide | null>(null)
  const rowWidth = useSharedValue(0)
  const close = useCallback(() => swipe.current?.close(), [])

  useEffect(() => {
    if (!enabled) close()
    return () => openRow.closed(close)
  }, [enabled, close])

  function onFull(side: SwipeSide, isFull: boolean) {
    if (isFull) pick()
    full.current = isFull ? side : null
  }

  function act(side: SwipeSide) {
    full.current = null
    close()
    onAction(side)
  }

  function button(side: SwipeSide, translation: SharedValue<number>) {
    const action = actions.find((one) => one.name === side)
    return action ? (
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
    ) : null
  }

  const has = (side: SwipeSide) => actions.some((one) => one.name === side)

  return (
    <OwnSwipeView
      swipes={enabled}
      onLayout={(event) => rowWidth.set(event.nativeEvent.layout.width)}
    >
      <Swipeable
        ref={swipe}
        enabled={enabled}
        dragOffsetFromLeft={DRAG_OFFSET}
        dragOffsetFromRight={-DRAG_OFFSET}
        overshootLeft={has("next")}
        overshootRight={has("played")}
        renderLeftActions={(_progress, translation) =>
          button("next", translation)
        }
        renderRightActions={(_progress, translation) =>
          button("played", translation)
        }
        onSwipeableWillOpen={() => {
          if (full.current === null) openRow.opened(close)
          else act(full.current)
        }}
        onSwipeableWillClose={() => openRow.closed(close)}
      >
        {children}
      </Swipeable>
    </OwnSwipeView>
  )
}
