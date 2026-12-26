// LOFI-FORK: the app's symbols (see FORK.md).
import { Host, Image } from "@expo/ui/swift-ui"
import { font } from "@expo/ui/swift-ui/modifiers"
import { View, processColor } from "react-native"

import { SymbolView, symbolSize } from "@/modules/podcasts/symbolView"

import { type SymbolProps } from "./symbol.types"

/** Whether SF Symbols exist here (AppleSymbol.tsx stands in for this file on Android). */
export const HAS_SYMBOLS: boolean = true

/**
 * One SF Symbol. It ignores touches, so the button around it keeps them, and VoiceOver reads the
 * button's words, not the symbol. An app without the native view draws it through SwiftUI, which
 * is slower in a list and knows its size only after the first frame.
 */
export function AppleSymbol({
  name,
  points,
  weight = "regular",
  color,
  box,
  moves = false,
}: SymbolProps) {
  if (SymbolView === null) {
    return (
      <View
        pointerEvents="none"
        style={
          box === undefined
            ? undefined
            : {
                width: box,
                height: box,
                alignItems: "center",
                justifyContent: "center",
              }
        }
      >
        {/* Without this SwiftUI pushes a symbol under the clock or the home bar out of its box. */}
        <Host matchContents ignoreSafeArea="all">
          <Image
            systemName={name}
            modifiers={[font({ size: points, weight })]}
            {...(color ? { color } : {})}
          />
        </Host>
      </View>
    )
  }
  const [width, height] =
    box === undefined ? symbolSize(name, points, weight) : [box, box]
  return (
    <SymbolView
      pointerEvents="none"
      name={name}
      points={points}
      weight={weight}
      moves={moves}
      tint={color === undefined ? null : processColor(color)}
      style={{ width, height }}
    />
  )
}
