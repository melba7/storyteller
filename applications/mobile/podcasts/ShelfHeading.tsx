// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { ChevronRight } from "lucide-react-native"
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { SPACE } from "@/apple-look/look"
import { useWordsWidth } from "@/apple-look/useWordsWidth"
import { Text } from "@/components/ui/text"
import { timedPress } from "@/modules/podcasts/routes"

import { SFIcon } from "./SFIcon"
import { usePageFrame } from "./usePageFrame"

/** What stands over a page's first heading, under the switch. */
const FIRST = 20

/**
 * The heading of a shelf on Home, New and Search: 22 semibold, with a chevron right behind it when
 * it opens the whole list. `line` is a quiet sentence under it, and `children` stand in its place.
 * The page's `first` heading stands closer to the switch.
 */
export function ShelfHeading({
  title,
  line,
  alert = false,
  first = false,
  onPress,
  children,
}: {
  title: string
  line?: string | null
  /** The line tells of a problem, so VoiceOver reads it at once. */
  alert?: boolean
  first?: boolean
  onPress?: () => void
  children?: ReactNode
}) {
  const { left, right } = usePageFrame()
  const tone = useTone()
  const words = useWordsWidth(title)
  return (
    <View
      style={{
        paddingLeft: left,
        paddingRight: right,
        paddingTop: first ? FIRST : SPACE.shelves,
        paddingBottom: SPACE.underHeading,
      }}
    >
      <Pressable
        className="flex-row items-center gap-1.5 self-start active:opacity-60"
        accessibilityRole="header"
        accessibilityLabel={title}
        {...(onPress ? { accessibilityHint: "Opens the whole list" } : {})}
        disabled={!onPress}
        hitSlop={{ top: 9, bottom: 9, left: 12, right: 24 }}
        {...(onPress ? { onPress: timedPress(onPress) } : {})}
      >
        <Text variant="heading" className="shrink" {...words}>
          {title}
        </Text>
        {onPress ? (
          <SFIcon
            name="chevron.right"
            size={15}
            color={tone.quiet}
            fallback={ChevronRight}
          />
        ) : null}
      </Pressable>
      {line ? (
        <Text
          variant="second"
          className="text-muted-foreground"
          numberOfLines={3}
          {...(alert ? { accessibilityRole: "alert" as const } : {})}
        >
          {line}
        </Text>
      ) : null}
      {children}
    </View>
  )
}
