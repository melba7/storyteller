// LOFI-FORK: the shapes that stand where a page's content is loading (see FORK.md).
import { type ReactNode, createContext, use } from "react"
import { type DimensionValue, View } from "react-native"
import Animated, { FadeIn, FadeOut } from "react-native-reanimated"

import { cn } from "@/lib/utils"

import { useTone } from "./Tone"
import { MOVE } from "./look"

/** What is there sooner than this never shows a shape: it would only flicker. */
const WAIT_MS = 300

/** The shapes' colour on what the page or the sheet around them has; null outside a group. */
const Card = createContext<string | null>(null)

/**
 * The loading shapes of one page. They stand still, come after 0.3 s and fade when the content is
 * there. To VoiceOver they are one thing that says "Loading".
 */
export function SkeletonGroup({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const { card } = useTone()
  return (
    <Card value={card}>
      <Animated.View
        entering={FadeIn.delay(WAIT_MS).duration(MOVE.quick)}
        exiting={FadeOut.duration(MOVE.quick)}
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
