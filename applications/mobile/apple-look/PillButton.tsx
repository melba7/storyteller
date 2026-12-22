// LOFI-FORK: the wide rounded button, such as Listen and Read (see FORK.md).
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { inkFor } from "@/modules/podcasts/playerSheet"
import { PressableScale } from "@/podcasts/PressableScale"
import { SFIcon } from "@/podcasts/SFIcon"
import { type SFIconProps } from "@/podcasts/sfIcon.types"

/**
 * A 48 pt pill. "filled" is the main action, "tinted" the second one, and "onColor" is white,
 * for a card in a cover's colour: pass that colour as `ink`. Give it `className="flex-1"` in a
 * row.
 */
export function PillButton({
  label,
  icon,
  tone,
  ink,
  onPress,
  accessibilityLabel,
  className,
  testID,
}: {
  label: string
  icon?: Pick<SFIconProps, "name" | "fallback" | "filled">
  tone: "filled" | "tinted" | "onColor"
  /** The words' colour on a white pill. */
  ink?: string
  onPress: () => void
  accessibilityLabel: string
  className?: string
  testID?: string
}) {
  const primary = useCSSVariable("--color-primary") as string
  // Not the theme's text on the accent: in dark, white on the light purple is hard to read.
  const color =
    tone === "filled"
      ? inkFor(primary)
      : tone === "tinted"
        ? primary
        : (ink ?? "#111111")
  return (
    <PressableScale
      className={cn(className)}
      {...(testID ? { testID } : {})}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
    >
      <View
        className={cn(
          "h-12 flex-row items-center justify-center gap-2 rounded-full px-4",
          tone === "filled" && "bg-primary",
          tone === "tinted" && "bg-primary/15",
          tone === "onColor" && "bg-white",
        )}
      >
        {icon ? <SFIcon {...icon} size={18} color={color} /> : null}
        <Text
          className="shrink text-base font-bold"
          // "Downloading · 45%" counts up: its digits keep one width, so the words stay put.
          style={{ color, fontVariant: ["tabular-nums"] }}
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}
