// LOFI-FORK: the shapes that stand where a page's content is loading (see FORK.md).
import { type ReactNode, createContext, useContext, useEffect } from "react"
import { type DimensionValue, View } from "react-native"
import Animated, {
  Easing,
  type SharedValue,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import { cn } from "@/lib/utils"

/** How long the light takes to cross a block, in milliseconds. */
const SWEEP_MS = 1300

/** Goes from 0 to 1 over and over; null outside a group. */
const Clock = createContext<SharedValue<number> | null>(null)

/**
 * The loading shapes of one page. One clock moves the light on all of them together. VoiceOver
 * does not see them.
 */
export function SkeletonGroup({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const clock = useSharedValue(0)
  const reduceMotion = useReducedMotion()
  useEffect(() => {
    if (reduceMotion) return
    clock.set(0)
    clock.set(
      withRepeat(
        withTiming(1, { duration: SWEEP_MS, easing: Easing.linear }),
        -1,
      ),
    )
    return () => cancelAnimation(clock)
  }, [clock, reduceMotion])
  return (
    <Clock.Provider value={reduceMotion ? null : clock}>
      <View
        className={cn(className)}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {children}
      </View>
    </Clock.Provider>
  )
}

/** The light that slides across one block, from just left of it to just right of it. */
function Band({ clock }: { clock: SharedValue<number> }) {
  const foreground = useCSSVariable("--color-foreground") as string
  const width = useSharedValue(0)
  const slide = useAnimatedStyle(() => ({
    // Not before the block is measured, or the light would stand still on it for a frame.
    opacity: width.get() > 0 ? 1 : 0,
    transform: [{ translateX: (clock.get() * 2 - 1) * width.get() }],
  }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", top: 0, bottom: 0, left: 0, right: 0 },
        slide,
      ]}
      onLayout={(event) => width.set(event.nativeEvent.layout.width)}
    >
      {/* The text colour at 6 %, so the light shows in every theme. */}
      <View
        style={{
          flex: 1,
          opacity: 0.06,
          backgroundImage: `linear-gradient(90deg, transparent, ${foreground}, transparent)`,
        }}
      />
    </Animated.View>
  )
}

/**
 * One grey block, the size of what is on its way. Its light moves only inside a
 * `SkeletonGroup` and with Reduce Motion off.
 */
export function Skeleton({
  width,
  height,
  radius = 8,
  className,
}: {
  width?: DimensionValue
  height: DimensionValue
  radius?: number
  className?: string
}) {
  const clock = useContext(Clock)
  return (
    <View
      className={cn("bg-secondary overflow-hidden", className)}
      style={{ width, height, borderRadius: radius }}
    >
      {clock ? <Band clock={clock} /> : null}
    </View>
  )
}
