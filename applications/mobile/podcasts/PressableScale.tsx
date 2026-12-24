// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { type ComponentProps, type ReactNode } from "react"
import {
  type GestureResponderEvent,
  Pressable,
  type StyleProp,
  type ViewStyle,
} from "react-native"
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated"

import { timedPress } from "@/modules/podcasts/routes"

import { pick, tap } from "./haptics"
import { type PressSize, pressLook } from "./pressScale"

// Reanimated 4's mass is 4, which would make this spring slow and wobbly.
const SPRING = { damping: 18, stiffness: 320, mass: 1 }

/**
 * A pressable that springs a little smaller while pressed, for artwork tiles, cards and the
 * fork's buttons. With Reduce Motion on it dims instead.
 * A full-width row passes `size="row"`, which shrinks it less.
 *
 * A press is felt too: a tap, or with `haptic="pick"` the tick for choosing a value. It comes
 * with the press itself, not with the touch, so a shelf dragged by a tile does not buzz. Pass
 * `haptic={false}` when `onPress` makes its own, or there are two.
 */
export function PressableScale({
  children,
  style,
  onPressIn,
  onPressOut,
  onPress,
  haptic = "tap",
  size = "tile",
  ...props
}: Omit<ComponentProps<typeof Pressable>, "style" | "children"> & {
  style?: StyleProp<ViewStyle>
  children?: ReactNode
  haptic?: "tap" | "pick" | false
  size?: PressSize
}) {
  const reduceMotion = useReducedMotion()
  const pressed = useSharedValue(0)
  // Read here: the style below runs on the UI thread, which can't call `pressLook`.
  const down = pressLook(size, reduceMotion)
  const look = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: pressed.get() === 1 ? down.opacity : 1 }
      : {
          transform: [
            {
              scale: withSpring(pressed.get() === 1 ? down.scale : 1, SPRING),
            },
          ],
        },
  )
  return (
    <Pressable
      {...props}
      // A Link around it passes its onPress in here too.
      {...(onPress
        ? {
            onPress: timedPress((event: GestureResponderEvent) => {
              if (haptic === "tap") tap()
              else if (haptic === "pick") pick()
              onPress(event)
            }),
          }
        : {})}
      onPressIn={(event) => {
        pressed.set(1)
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        pressed.set(0)
        onPressOut?.(event)
      }}
    >
      <Animated.View style={[style, look]}>{children}</Animated.View>
    </Pressable>
  )
}
