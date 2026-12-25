// LOFI-FORK: the podcasts section's screens (see FORK.md).
import type { LucideIcon } from "lucide-react-native"
import { useState } from "react"
import { View } from "react-native"
import Animated, { FadeIn } from "react-native-reanimated"

import { MainPill, WordButton } from "@/apple-look/Buttons"
import { useTone } from "@/apple-look/Tone"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import {
  capsuleColors,
  offTheFold,
  underTheFold,
} from "@/apple-look/emptyPlace"
import { MOVE } from "@/apple-look/look"
import { fillsScreen } from "@/apple-look/sheetFrame"
import { useHalfFolded } from "@/apple-look/useHalfFolded"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import type { SheetColors } from "@/modules/podcasts/playerSheet"

/** Apple's symbol is 48 high. Lucide draws in 43 of the 48 parts of its box. */
const SYMBOL = 54
/** The words are not wider than this, so a wide page does not make one long line of them. */
const WORDS_WIDTH = 300
/** Up to here a title grows with iOS's text size: a long word must fit in one line. */
const TITLE_MOST = 2

interface Way {
  label: string
  onPress: () => void
}

/**
 * What a page shows when it has nothing: a large quiet symbol, a title, a sentence of one or two
 * lines and, when there is a next step, one capsule for it. `second` is another way on, as a plain
 * word under the capsule. The same for an error (`tone="error"`) and without a network. It stands in
 * the middle of the free room, and on a half folded phone in the left half, or in the lower one: in
 * a page that scrolls the room is given by `contentContainerStyle={{ flexGrow: 1 }}`, elsewhere by a
 * parent with `flex-1`.
 * On a sheet of an artwork's colour pass its `colors`: the theme's own can't be read there. Their
 * `capsule` is for a player without a cover.
 */
export function EmptyState({
  icon,
  title,
  body,
  action,
  second,
  colors,
}: {
  icon: LucideIcon
  title: string
  body?: string
  action?: Way
  second?: Way
  tone?: "error"
  colors?: Pick<SheetColors, "ink" | "tint" | "rest" | "top"> & {
    capsule?: { fill: string; ink: string }
  }
}) {
  const tone = useTone()
  const room = useWindowFrame()
  const bent = useHalfFolded()
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  // On a phone on its side the button would lie below the screen's edge.
  const low = fillsScreen(room)
  const under = bent ? underTheFold(room, height) : null
  const quiet = colors?.tint ?? tone.quiet
  return (
    <Animated.View
      entering={FadeIn.duration(MOVE.quick)}
      style={{
        flexGrow: 1,
        justifyContent: "flex-end",
        paddingRight: bent ? offTheFold(room, width) : 0,
      }}
      onLayout={(event) => setSize(event.nativeEvent.layout)}
    >
      <View
        className={`items-center justify-center px-8 ${low ? "py-4" : "py-6"}`}
        style={under === null ? { flexGrow: 1 } : { minHeight: under }}
      >
        <Icon as={icon} size={SYMBOL} strokeWidth={1.5} color={quiet} />
        <Text
          variant="heading"
          className="mt-3 text-center"
          style={{ color: colors?.ink ?? tone.ink, maxWidth: WORDS_WIDTH }}
          maxFontSizeMultiplier={TITLE_MOST}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {body ? (
          <Text
            variant="second"
            className="mt-1.5 text-center"
            style={{ color: quiet, maxWidth: WORDS_WIDTH }}
            // No single word on the last line.
            lineBreakStrategyIOS="push-out"
          >
            {body}
          </Text>
        ) : null}
        {action ? (
          <View className="mt-5 max-w-full items-center gap-1">
            <MainPill
              label={action.label}
              accessibilityLabel={action.label}
              onPress={action.onPress}
              colors={capsuleColors(tone, colors)}
            />
            {second ? (
              <WordButton
                label={second.label}
                accessibilityLabel={second.label}
                onPress={second.onPress}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </Animated.View>
  )
}
