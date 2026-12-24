// LOFI-FORK: one choice of a sheet, such as a speed or a sleep time (see FORK.md).
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { inkFor } from "@/modules/podcasts/playerSheet"

import { PressableScale } from "./PressableScale"

/** At least 44 pt high. The chosen one is filled with the accent. */
export function ChoiceChip({
  label,
  chosen = false,
  destructive = false,
  onPress,
  accessibilityLabel = label,
  className = "grow",
}: {
  label: string
  chosen?: boolean
  destructive?: boolean
  onPress: () => void
  accessibilityLabel?: string
  /** How much of its row it takes. */
  className?: string
}) {
  const primary = useCSSVariable("--color-primary") as string
  return (
    <PressableScale
      className={className}
      haptic="pick"
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: chosen }}
      onPress={onPress}
    >
      <View
        className={cn(
          // No more at the sides: with bold text "45 minutes" was written smaller than "1 hour".
          "min-h-11 items-center justify-center rounded-full px-2 py-2",
          chosen ? "bg-primary" : "bg-secondary",
        )}
      >
        <Text
          className={cn(
            "text-center font-semibold",
            destructive ? "text-destructive" : "text-foreground",
          )}
          // Not the theme's text on the accent: in dark, white on the light purple is hard to read.
          style={chosen ? { color: inkFor(primary) } : undefined}
          // One line, so the chips of a row are equally high. With bold or large text "1.0x" broke
          // into "1.0" and "x", and "30 minutes" was high and round beside "1 hour".
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          adjustsFontSizeToFit
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}
