// LOFI-FORK: the book page's row of square buttons (see FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { Text } from "@/components/ui/text"
import { PressableScale } from "@/podcasts/PressableScale"
import { SFIcon } from "@/podcasts/SFIcon"
import { type SFIconProps } from "@/podcasts/sfIcon.types"

/**
 * An icon over a word, at least 64 pt high; squares in a row share its width.
 *
 * With `onPress` it is a button. A menu opens from it in one of two ways: put the square inside
 * the menu as its trigger, or pass the menu's own trigger as `children`, which then lies over
 * the square and speaks for it.
 */
export function SquareAction({
  label,
  icon,
  onPress,
  children,
  accessibilityLabel = label,
  testID,
}: {
  label: string
  icon: Pick<SFIconProps, "name" | "fallback" | "filled">
  onPress?: () => void
  children?: ReactNode
  accessibilityLabel?: string
  testID?: string
}) {
  const foreground = useCSSVariable("--color-foreground") as string
  const face = (
    <View className="bg-secondary min-h-16 items-center justify-center gap-1 rounded-[16px] px-1 py-2">
      <SFIcon {...icon} size={22} color={foreground} />
      <Text
        className="self-stretch text-center text-xs font-semibold"
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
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
