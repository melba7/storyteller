// LOFI-FORK: date, title and show (or chapter, title and author) of a player (see FORK.md).
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"

import { Text } from "@/components/ui/text"

import { usePlayerColors } from "./PlayerGround"
import { WORDS_MAX_SCALE } from "./playerPlan"

export interface PlayerSecondLine {
  label: string
  /** Leads to the show or the author. */
  onPress?: (() => void) | undefined
  /** What VoiceOver reads, when it is more than the words. */
  accessibilityLabel?: string | undefined
}

/** About what a space takes in the title. */
const SPACE_WIDE = 6

/** A long title takes two lines and ends in "…" (Mo's choice), or one where there is no room. */
export function PlayerWords({
  over,
  title,
  second,
  lines,
  onLines,
  picture,
  menu,
}: {
  /** The date, or the chapter. */
  over?: string | null | undefined
  title: string
  second?: PlayerSecondLine | null | undefined
  lines: 1 | 2
  /** Told how many lines the title takes and how long they are together, once it is drawn. */
  onLines: (count: number, length: number) => void
  /** A small picture at the left, such as the show's cover when the big one is the episode's. */
  picture?: ReactNode
  /** The "…", where it does not stand in the strip. */
  menu?: ReactNode
}) {
  const colors = usePlayerColors()
  return (
    <View className="flex-row items-center gap-3">
      {picture}
      <View className="flex-1">
        {over ? (
          <Text
            variant="caption"
            style={{ color: colors.tint }}
            numberOfLines={1}
            maxFontSizeMultiplier={WORDS_MAX_SCALE}
          >
            {over}
          </Text>
        ) : null}
        <Text
          variant="heading"
          style={{ color: colors.ink }}
          numberOfLines={lines}
          maxFontSizeMultiplier={WORDS_MAX_SCALE}
          onTextLayout={({ nativeEvent: { lines: drawn } }) =>
            onLines(
              drawn.length,
              // A space stood where one line went on to the next.
              drawn.reduce((sum, line) => sum + line.width + SPACE_WIDE, 0) -
                SPACE_WIDE,
            )
          }
        >
          {title}
        </Text>
        {second ? <SecondLine second={second} color={colors.tint} /> : null}
      </View>
      {menu}
    </View>
  )
}

function SecondLine({
  second,
  color,
}: {
  second: PlayerSecondLine
  color: string
}) {
  const words = (
    <Text
      variant="heading"
      role="none"
      className="font-normal"
      style={{ color }}
      numberOfLines={1}
      maxFontSizeMultiplier={WORDS_MAX_SCALE}
    >
      {second.label}
    </Text>
  )
  if (!second.onPress) return words
  return (
    <Pressable
      className="self-start active:opacity-60"
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={second.accessibilityLabel ?? second.label}
      onPress={second.onPress}
    >
      {words}
    </Pressable>
  )
}
