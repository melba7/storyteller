// LOFI-FORK: a coloured tile that opens a category's chart or a tag's books (see FORK.md).
import { View } from "react-native"

import { type Symbol as TileSymbol } from "@/apple-look/Buttons"
import { RADIUS } from "@/apple-look/look"
import { Text } from "@/components/ui/text"

import { PressableScale } from "./PressableScale"
import { SFIcon } from "./SFIcon"

/** A tile's height for its width, and how large its symbol is: it ends above a name of one line. */
const HEIGHT = 0.56
const SYMBOL = 0.2
/** The name stays whole at large text sizes; the tile's height is fixed. */
const NAME_MAX_SCALE = 1.3

/**
 * The colour, a little lighter at the top, the name at the bottom and, where there is one, a large
 * symbol in a lighter shade at the top right. Search has them in the page's grid in both halves of
 * the app.
 */
export function ColorTile({
  name,
  symbol,
  colors: { from, to, symbol: shade },
  width,
  label,
  onPress,
}: {
  name: string
  symbol?: TileSymbol | undefined
  /** From `categoryColors()` or `tagColors()`. */
  colors: { from: string; to: string; symbol: string }
  width: number
  /** What VoiceOver reads. */
  label: string
  onPress: () => void
}) {
  return (
    <PressableScale
      size="tile"
      style={{
        width,
        height: Math.round(width * HEIGHT),
        borderRadius: RADIUS.card,
        backgroundImage: `linear-gradient(180deg, ${from}, ${to} 60%)`,
        overflow: "hidden",
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
    >
      {symbol ? (
        <View className="absolute top-3 right-3">
          <SFIcon
            {...symbol}
            size={Math.round(width * SYMBOL)}
            color={shade}
            filled
          />
        </View>
      ) : null}
      <Text
        variant="cardTitle"
        maxFontSizeMultiplier={NAME_MAX_SCALE}
        className="absolute right-3 bottom-3 left-3 text-white"
        numberOfLines={2}
      >
        {name}
      </Text>
    </PressableScale>
  )
}
