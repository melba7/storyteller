// LOFI-FORK: a few lines of a book as the settings make them (see FORK.md).
import { Text, View, useColorScheme } from "react-native"

import { RADIUS } from "@/apple-look/look"
import { type ColorTheme, type Preferences } from "@/database/preferencesTypes"

import { fontFace, markColor, pageTheme } from "./reading"

/** The reader's size at 100%. */
const SIZE = 17

/**
 * Every change on the page Reading is seen here at once: colours, font, size, line height,
 * alignment, margins and the marked sentence. The editor of a theme passes its `colors`.
 *
 * The words are Lewis Carroll's. They are short, so that they stand evenly in justified lines too.
 */
export function PagePreview({
  preferences,
  colors,
}: {
  preferences: Preferences
  colors?: Pick<ColorTheme, "foreground" | "background">
}) {
  const current = pageTheme(preferences, useColorScheme() === "dark")
  const theme = colors ?? current
  const { typography, layout, readaloudDecoratorStyle, readaloudColor } =
    preferences
  const size = SIZE * typography.scale
  return (
    <View
      className="border-border mt-7 overflow-hidden border py-5"
      style={{
        backgroundColor: theme?.background,
        borderRadius: RADIUS.group,
        paddingLeft: 20 + (layout.marginLeft ?? 0),
        paddingRight: 20 + (layout.marginRight ?? 0),
      }}
      accessible
      accessibilityLabel="How a page looks"
    >
      <Text
        allowFontScaling={false}
        numberOfLines={7}
        style={{
          color: theme?.foreground,
          fontFamily: fontFace(typography.fontFamily),
          fontSize: size,
          lineHeight: size * typography.lineHeight,
          textAlign: typography.alignment,
        }}
      >
        Alice was beginning to get very tired of sitting by her sister on the
        bank,{" "}
        <Text
          style={
            readaloudDecoratorStyle === "underline"
              ? { textDecorationLine: "underline" }
              : { backgroundColor: markColor(readaloudColor, theme) }
          }
        >
          and of having nothing to do:
        </Text>{" "}
        once or twice she had peeped into the book her sister was reading.
      </Text>
    </View>
  )
}
