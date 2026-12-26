import { Pressable, StyleSheet, View, type ViewStyle } from "react-native"

import { HIGHLIGHTS, highlightTint } from "@/apple-look/reader/markColors"
import { type HighlightTint } from "@/colors"
import { useColorTheme } from "@/hooks/useColorTheme"

type Props = {
  style?: ViewStyle | undefined
  value?: HighlightTint | undefined
  onChange: (value: HighlightTint) => void
}

export function HighlightColorPicker({ style, value, onChange }: Props) {
  const page = useColorTheme()
  return (
    <View style={[styles.container, style]}>
      {HIGHLIGHTS.map((color) => (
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
                backgroundColor: highlightTint(color, page),
                borderColor: value === color ? page.foreground : "transparent",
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
