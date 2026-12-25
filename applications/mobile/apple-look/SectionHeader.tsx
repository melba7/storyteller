// LOFI-FORK: a section's heading, the same in both halves (see docs/POLISH-DESIGN.md, FORK.md).
import { ChevronRight } from "lucide-react-native"
import { type AccessibilityRole, Pressable, View } from "react-native"

import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { timedPress } from "@/modules/podcasts/routes"
import { SFIcon } from "@/podcasts/SFIcon"

import { useTone } from "./Tone"
import { useWordsWidth } from "./useWordsWidth"

interface Props {
  title: string
  /** Opens the list behind the heading. Without it the heading is plain, with no chevron. */
  onPress?: () => void
  /** A quiet line under the heading, such as "3 episodes · 1h 52m". */
  line?: string | undefined
  /** What VoiceOver reads for the pressable heading. */
  accessibilityLabel?: string
  accessibilityRole?: AccessibilityRole
  className?: string
}

/**
 * Apple's section heading: 22 semibold. One that opens a list has a chevron directly after its
 * words, and no "See All". The whole heading is the button.
 */
export function SectionHeader({
  title,
  onPress,
  line,
  accessibilityLabel,
  accessibilityRole = "button",
  className,
}: Props) {
  const tone = useTone()
  const { key, style: width, onTextLayout, onRoom } = useWordsWidth(title)
  const content = (
    <>
      <View className="flex-row items-center gap-[5px]" onLayout={onRoom}>
        <Text
          key={key}
          variant="heading"
          className="shrink"
          style={[{ color: tone.ink }, width]}
          onTextLayout={onTextLayout}
        >
          {title}
        </Text>
        {onPress ? (
          <SFIcon
            name="chevron.right"
            size={14}
            weight="semibold"
            color={tone.quiet}
            fallback={ChevronRight}
          />
        ) : null}
      </View>
      {line ? (
        <Text variant="second" style={{ color: tone.quiet }}>
          {line}
        </Text>
      ) : null}
    </>
  )

  if (!onPress) return <View className={cn(className)}>{content}</View>

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      onPress={timedPress(onPress)}
      className={cn("active:opacity-60", className)}
    >
      {content}
    </Pressable>
  )
}
