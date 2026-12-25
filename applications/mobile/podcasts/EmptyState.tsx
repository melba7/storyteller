// LOFI-FORK: the podcasts section's screens (see FORK.md).
import type { LucideIcon } from "lucide-react-native"
import { View, useWindowDimensions } from "react-native"
import Animated, { FadeIn } from "react-native-reanimated"

import { SmallPill } from "@/apple-look/Buttons"
import { useTone } from "@/apple-look/Tone"
import { MOVE } from "@/apple-look/look"
import { fillsScreen } from "@/apple-look/sheetFrame"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import type { SheetColors } from "@/modules/podcasts/playerSheet"

/** The words are not wider than this, so a wide page does not make one long line of them. */
const WORDS_WIDTH = 300

/**
 * What a page shows when it has nothing: a quiet symbol, one line, one sentence and, when there is a
 * next step, one button for it. The same for an error (`tone="error"`) and without a network. It
 * stands in the middle of the free room: in a page that scrolls the room is given by
 * `contentContainerStyle={{ flexGrow: 1 }}`, elsewhere by a parent with `flex-1`.
 * On a sheet of an artwork's colour pass its `colors`: the theme's own can't be read there.
 */
export function EmptyState({
  icon,
  title,
  body,
  action,
  colors,
}: {
  icon: LucideIcon
  title: string
  body?: string
  action?: { label: string; onPress: () => void }
  tone?: "error"
  colors?: Pick<SheetColors, "ink" | "tint" | "rest" | "top">
}) {
  const tone = useTone()
  // On a phone on its side the button would lie below the screen's edge.
  const low = fillsScreen(useWindowDimensions())
  const quiet = colors?.tint ?? tone.quiet
  return (
    <Animated.View
      entering={FadeIn.duration(MOVE.quick)}
      style={{ flexGrow: 1 }}
    >
      <View
        className={`grow items-center justify-center px-8 ${low ? "py-4" : "py-10"}`}
      >
        <Icon as={icon} size={44} strokeWidth={1.5} color={quiet} />
        <Text
          variant="heading"
          className="mt-4 text-center"
          style={{ color: colors?.ink ?? tone.ink, maxWidth: WORDS_WIDTH }}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {body ? (
          <Text
            variant="second"
            className="mt-1.5 text-center"
            style={{ color: quiet, maxWidth: WORDS_WIDTH }}
          >
            {body}
          </Text>
        ) : null}
        {action ? (
          <View className="mt-5">
            <SmallPill
              label={action.label}
              accessibilityLabel={action.label}
              onPress={action.onPress}
            />
          </View>
        ) : null}
      </View>
    </Animated.View>
  )
}
