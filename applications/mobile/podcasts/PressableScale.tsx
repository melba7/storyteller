// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { type ComponentProps, type ReactNode } from "react"
import {
  type GestureResponderEvent,
  Pressable,
  type StyleProp,
  View,
  type ViewStyle,
} from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

import { timedPress } from "@/modules/podcasts/routes"

import { pick, tap } from "./haptics"
import { PRESS, type PressSize, dims } from "./pressScale"

type Props = Omit<ComponentProps<typeof Pressable>, "style" | "children"> & {
  style?: StyleProp<ViewStyle>
  children?: ReactNode
  haptic?: "tap" | "pick" | false
  size?: PressSize
}

/**
 * Whatever can be pressed in the fork's screens. A button dims while the finger is on it. A cover,
 * a card and a row show nothing, because the page they open starts at once: pass `size="tile"` or
 * `size="row"`, or leave it to how large they are (pressScale.ts). `style` is for the view inside.
 *
 * A press is felt too: a tap, or with `haptic="pick"` the tick for choosing a value. It comes
 * with the press itself, not with the touch, so a shelf dragged by a tile does not buzz. Pass
 * `haptic={false}` when `onPress` makes its own, or there are two.
 */
export function PressableScale({ size, ...props }: Props) {
  return size === "tile" || size === "row" ? (
    <Still {...props} />
  ) : (
    <Dimming {...props} {...(size ? { size } : {})} />
  )
}

/** The press with its haptic. A Link around it passes its onPress in here too. */
function felt(
  onPress: Props["onPress"],
  haptic: Props["haptic"] = "tap",
): Pick<Props, "onPress"> {
  if (!onPress) return {}
  return {
    onPress: timedPress((event: GestureResponderEvent) => {
      if (haptic === "tap") tap()
      else if (haptic === "pick") pick()
      onPress(event)
    }),
  }
}

/** Without an animated view, which matters in a long list. */
function Still({ children, style, onPress, haptic, ...props }: Props) {
  return (
    <Pressable {...props} {...felt(onPress, haptic)}>
      <View style={style}>{children}</View>
    </Pressable>
  )
}

function Dimming({
  children,
  style,
  onPressIn,
  onPressOut,
  onPress,
  haptic,
  size,
  ...props
}: Props) {
  const pressed = useSharedValue(false)
  const look = usePressLook(pressed)
  return (
    <Pressable
      {...props}
      {...felt(onPress, haptic)}
      onPressIn={(event) => {
        pressed.set(isButton(size, event.currentTarget))
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        pressed.set(false)
        onPressOut?.(event)
      }}
    >
      <Animated.View style={[style, look]}>{children}</Animated.View>
    </Pressable>
  )
}

/** Measured only when it is pressed, and only when it does not say what it is. */
function isButton(
  size: PressSize | undefined,
  pressed: GestureResponderEvent["currentTarget"],
): boolean {
  if (size !== undefined || typeof pressed === "number") {
    return dims(size ?? "button", 0, 0)
  }
  const { width, height } = pressed.getBoundingClientRect()
  return dims(undefined, width, height)
}

function usePressLook(pressed: SharedValue<boolean>) {
  return useAnimatedStyle(() => ({
    opacity: withTiming(pressed.get() ? PRESS.opacity : 1, {
      duration: pressed.get() ? PRESS.down : PRESS.up,
    }),
  }))
}
