// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Symbol } from "@/apple-look/Symbol"

import { type SFIconProps } from "./sfIcon.types"

/**
 * A real SF Symbol. It ignores touches, so the Pressable around it keeps them (and VoiceOver
 * reads the Pressable's label, not the symbol).
 */
export function SFIcon({ name, size, color, weight, moves }: SFIconProps) {
  return (
    <Symbol
      name={name}
      points={size}
      color={color}
      weight={weight}
      moves={moves}
    />
  )
}
