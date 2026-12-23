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
          "min-h-11 items-center justify-center rounded-full px-3 py-2",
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
          numberOfLines={2}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}
