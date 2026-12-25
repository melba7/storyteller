// LOFI-FORK: the shapes that stand where a page's content is loading (see FORK.md).
import { type ReactNode, createContext, use } from "react"
import { type DimensionValue, View } from "react-native"
import Animated, {
  ReduceMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated"

import { cn } from "@/lib/utils"

import { useTone } from "./Tone"
import { MOVE } from "./look"
import { SHAPES_WAIT, shapesSeen } from "./skeletonFade"

/** A fade, and no move, so it is there with Reduce Motion as well. */
const FADE = { duration: MOVE.quick, reduceMotion: ReduceMotion.Never } as const

/** The shapes' colour on what the page or the sheet around them has; null outside a group. */
const Card = createContext<string | null>(null)

/**
 * The loading shapes of one page. They stand still, come after 0.3 s and fade when the content is
 * there. To VoiceOver they are one thing that says "Loading".
 */
export function SkeletonGroup({
  children,
  className,
  underWords = false,
}: {
  children: ReactNode
  className?: string
  /** Words take their very place: they are gone at once, because nobody can read over a fade. */
  underWords?: boolean
}) {
  const { card } = useTone()
  const began = useSharedValue<number | null>(null)
  const come = () => {
    "worklet"
    began.set(Date.now())
    return {
      initialValues: { opacity: 0 },
      animations: {
        opacity: withDelay(
          SHAPES_WAIT,
          withTiming(1, FADE),
          ReduceMotion.Never,
        ),
      },
    }
  }
  // Reanimated's own FadeOut begins at 1. So shapes that nobody had seen yet flashed up for a moment
  // over the content that came before them.
  const leave = () => {
    "worklet"
    return {
      initialValues: { opacity: shapesSeen(began.get(), Date.now()) },
      animations: { opacity: withTiming(0, FADE) },
    }
  }
  return (
    <Card value={card}>
      <Animated.View
        entering={come}
        {...(underWords ? {} : { exiting: leave })}
        className={cn(className)}
        accessible
        accessibilityLabel="Loading"
      >
        {children}
      </Animated.View>
    </Card>
  )
}

/** One still, quiet block, the size of what is on its way. */
export function Skeleton({
  width,
  height,
  radius = 8,
  onCard = false,
  className,
}: {
  width?: DimensionValue
  height: DimensionValue
  radius?: number
  /** It stands in a group, which has the shapes' own colour: it takes a tint of the text's. */
  onCard?: boolean
  className?: string
}) {
  const card = use(Card)
  return (
    <View
      className={cn(onCard ? "bg-foreground/10" : "bg-secondary", className)}
      style={{
        width,
        height,
        borderRadius: radius,
        ...(card === null || onCard ? {} : { backgroundColor: card }),
      }}
    />
  )
}
