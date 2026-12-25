// LOFI-FORK: a few lines of a book as the settings make them (see FORK.md).
import { Text, View, useColorScheme } from "react-native"

import { RADIUS } from "@/apple-look/look"
import { type Preferences } from "@/database/preferencesTypes"

import { fontFace, markColor, pageTheme } from "./reading"

/** The reader's size at 100%. */
const SIZE = 17

/**
 * Every change on the page Reading is seen here at once: colours, font, size, line height,
 * alignment, margins and the marked sentence.
 */
export function PagePreview({ preferences }: { preferences: Preferences }) {
  const theme = pageTheme(preferences, useColorScheme() === "dark")
  const { typography, layout, readaloudDecoratorStyle, readaloudColor } =
    preferences
  const size = SIZE * typography.scale
  return (
    <View
      className="border-border mt-4 overflow-hidden border py-5"
      style={{
        backgroundColor: theme?.background,
        borderRadius: RADIUS.group,
        paddingLeft: 20 + (layout.marginLeft ?? 0),
        paddingRight: 20 + (layout.marginRight ?? 0),
        maxHeight: 220,
      }}
      accessible
      accessibilityLabel="How a page looks"
    >
      <Text
        allowFontScaling={false}
        style={{
          color: theme?.foreground,
          fontFamily: fontFace(typography.fontFamily),
          fontSize: size,
          lineHeight: size * typography.lineHeight,
          textAlign: typography.alignment,
        }}
      >
        It is a truth universally acknowledged, that a single man in possession
        of a good fortune, must be in want of a wife.{" "}
        <Text
          style={
            readaloudDecoratorStyle === "underline"
              ? { textDecorationLine: "underline" }
              : { backgroundColor: markColor(readaloudColor) }
          }
        >
          However little known the feelings or views of such a man may be on his
          first entering a neighbourhood,
        </Text>{" "}
        this truth is so well fixed in the minds of the surrounding families.
      </Text>
    </View>
  )
}
