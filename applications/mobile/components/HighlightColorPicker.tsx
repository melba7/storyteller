import { Pressable, StyleSheet, View, type ViewStyle } from "react-native"

import {
  type HighlightTint,
  highlightTints,
  highlightUnderlines,
} from "@/colors"
import { useColorTheme } from "@/hooks/useColorTheme"

type Props = {
  style?: ViewStyle | undefined
  value?: HighlightTint | undefined
  onChange: (value: HighlightTint) => void
}

export function HighlightColorPicker({ style, value, onChange }: Props) {
  const { foreground, dark } = useColorTheme()
  return (
    <View style={[styles.container, style]}>
      {(
        Object.keys(
          highlightTints[dark ? "dark" : "light"],
        ) as Array<HighlightTint>
      ).map((color) => (
        <Pressable
          key={color}
          accessibilityLabel={`Highlight color ${color}`}
          accessibilityRole="button"
          accessibilityState={{ selected: value === color }}
          className="items-center justify-center active:opacity-50"
          style={styles.button}
          onPress={() => onChange(color)}
        >
          <View
            style={[
              styles.color,
              {
                backgroundColor:
                  highlightUnderlines[dark ? "dark" : "light"][color],
                borderColor: value === color ? foreground : "transparent",
              },
            ]}
          />
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
  },
  button: {
    width: 44,
    height: 44,
  },
  color: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
  },
})
