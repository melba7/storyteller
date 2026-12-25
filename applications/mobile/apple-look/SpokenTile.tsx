// LOFI-FORK: what VoiceOver finds of a tile that opens with a zoom or holds a menu (see FORK.md).
import { type ReactElement } from "react"
import { type AccessibilityProps, View } from "react-native"

/**
 * The router puts such a tile in a view of no size, and iOS leaves everything inside a view of
 * no size out for VoiceOver. This frame is as big as the tile and speaks for it. A double tap
 * lands in its middle, so on the tile.
 */
export function SpokenTile({
  tile,
  children,
}: {
  /** The tile, for whom the frame speaks. */
  tile: ReactElement<AccessibilityProps>
  /** The router's link around it. */
  children: ReactElement
}) {
  const { accessibilityLabel, accessibilityValue, accessibilityHint } =
    tile.props
  return (
    <View
      accessible
      accessibilityRole={tile.props.accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={accessibilityValue}
      accessibilityHint={accessibilityHint}
    >
      {children}
    </View>
  )
}
