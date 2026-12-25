// LOFI-FORK: the book page's row of square buttons (see FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { PressableScale } from "@/podcasts/PressableScale"
import { SFIcon } from "@/podcasts/SFIcon"
import { type SFIconProps } from "@/podcasts/sfIcon.types"

import { Ring } from "./Ring"
import { useTone } from "./Tone"
import { RADIUS } from "./look"

/**
 * An icon over a word, at least 64 pt high; squares in a row share its width.
 *
 * With `onPress` it is a button. A menu opens from it in one of two ways: put the square inside
 * the menu as its trigger, or pass the menu's own trigger as `children`, which then lies over
 * the square and speaks for it. With `progress` (0 to 100) a ring around the icon shows how far a
 * download is.
 */
export function SquareAction({
  label,
  icon,
  onPress,
  children,
  accessibilityLabel = label,
  testID,
  progress = null,
}: {
  label: string
  icon: Pick<SFIconProps, "name" | "fallback" | "filled">
  onPress?: () => void
  children?: ReactNode
  accessibilityLabel?: string
  testID?: string
  progress?: number | null
}) {
  const tone = useTone()
  const face = (
    <View
      className="min-h-16 items-center justify-center gap-1 px-1 py-2"
      style={{ borderRadius: RADIUS.card, backgroundColor: tone.card }}
    >
      {/* One height with and without the ring, so the words of a row line up. */}
      <View className="h-[26px] items-center justify-center">
        {progress === null ? (
          <SFIcon {...icon} size={20} color={tone.accent} />
        ) : (
          <Ring
            fraction={progress / 100}
            size={26}
            width={2.5}
            color={tone.accent}
            track={tone.line}
          >
            <SFIcon {...icon} size={10} weight="semibold" color={tone.accent} />
          </Ring>
        )}
      </View>
      <Text
        variant="date"
        className="self-stretch text-center"
        style={{ color: tone.ink, fontVariant: ["tabular-nums"] }}
        numberOfLines={1}
        maxFontSizeMultiplier={1.4}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {label}
      </Text>
    </View>
  )
  if (onPress) {
    return (
      <PressableScale
        size="button"
        className="flex-1"
        {...(testID ? { testID } : {})}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
      >
        {face}
      </PressableScale>
    )
  }
  return (
    <View
      className="flex-1"
      {...(testID ? { testID } : {})}
      // A menu reads the label of its trigger from here.
      accessibilityLabel={accessibilityLabel}
    >
      {children ? (
        <>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {face}
          </View>
          <View className="absolute inset-0">{children}</View>
        </>
      ) : (
        face
      )}
    </View>
  )
}
