// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { type LucideIcon } from "lucide-react-native"
import { type SFSymbol } from "sf-symbols-typescript"

import { type SymbolWeight } from "@/apple-look/symbol.types"

export type SFIconProps = {
  /** The SF Symbol drawn on iOS. */
  name: SFSymbol
  size: number
  /** The weight of the words beside it (regular when left out). */
  weight?: SymbolWeight | undefined
  /** Another symbol grows in while the old one shrinks away (play and pause). */
  moves?: boolean | undefined
  /**
   * A "#rrggbb" colour. Left out, iOS draws the symbol in its own label colour, not the
   * section's text colour, so pass the theme's colour wherever the Appearance can differ.
   */
  color?: string | undefined
  /** What is drawn where SF Symbols don't exist (Android, the web). */
  fallback: LucideIcon
  /** The fallback is drawn solid (play, pause). */
  filled?: boolean
  /** A number drawn in the middle of the fallback arrow (skip seconds). */
  badge?: number
}
