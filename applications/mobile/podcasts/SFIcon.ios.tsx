// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { AppleSymbol } from "@/apple-look/AppleSymbol"

import { type SFIconProps } from "./sfIcon.types"

/**
 * A real SF Symbol. It ignores touches, so the Pressable around it keeps them (and VoiceOver
 * reads the Pressable's label, not the symbol).
 */
export function SFIcon({ name, size, color, weight, moves }: SFIconProps) {
  return (
    <AppleSymbol
      name={name}
      points={size}
      color={color}
      weight={weight}
      moves={moves}
    />
  )
}
