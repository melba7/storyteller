// LOFI-FORK: the players' row of chips, such as Speed and Sleep (see FORK.md).
import { type ComponentProps } from "react"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { PressableScale } from "@/podcasts/PressableScale"
import { SFIcon } from "@/podcasts/SFIcon"
import { type SFIconProps } from "@/podcasts/sfIcon.types"

/**
 * A symbol, or a short value such as "1.2×", over one word. It is at least 56 pt high; chips in
 * a row share its width. `on` turns its colours around.
 */
export function PlayerChip({
  label,
  icon,
  big,
  on = false,
  ink,
  rest,
  sheet,
  onPress,
  accessibilityLabel,
  testID,
  className = "flex-1",
  ref,
}: {
  label: string
  icon?: Pick<SFIconProps, "name" | "fallback" | "filled">
  /** Stands where the symbol would. */
  big?: string
  on?: boolean
  /** The player's text colour. */
  ink: string
  /** The chip's background while it is off. */
  rest: string
  /** The player's own colour: the words on a chip that is on. */
  sheet: string
  onPress: () => void
  /** The full words. */
  accessibilityLabel: string
  testID?: string
  /** "" for a chip that is a menu's trigger: the box around the menu takes the width. */
  className?: string
  /** A menu's trigger measures the chip through it (Android's menu opens only then). */
  ref?: ComponentProps<typeof PressableScale>["ref"]
}) {
  const color = on ? sheet : ink
  return (
    <PressableScale
      ref={ref}
      className={className}
      {...(testID ? { testID } : {})}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: on }}
      onPress={onPress}
    >
      <View
        className="min-h-14 items-center justify-center gap-1 rounded-[16px] px-1 py-1.5"
        style={{ backgroundColor: on ? ink : rest }}
      >
        {/* One height for every symbol and for a value, so the words of a row line up. */}
        <View className="h-6 items-center justify-center self-stretch">
          {big === undefined ? (
            icon && <SFIcon {...icon} size={20} color={color} />
          ) : (
            <Text
              // Not 20: grown to 1.2 times, that is a hair more than the box's 24 pt. A text that
              // does not fit shrinks, but its line height does not, so it ended at 4 pt.
              className="text-base leading-[19px] font-extrabold"
              style={{ color, fontVariant: ["tabular-nums"] }}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              adjustsFontSizeToFit
            >
              {big}
            </Text>
          )}
        </View>
        <Text
          className="self-stretch text-center text-[11px] font-bold"
          style={{ color }}
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}
