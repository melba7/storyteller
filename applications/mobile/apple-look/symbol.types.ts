// LOFI-FORK: the app's symbols (see FORK.md).
import { type ColorValue } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

export type SymbolWeight =
  | "light"
  | "regular"
  | "medium"
  | "semibold"
  | "bold"
  | "heavy"

export type SymbolProps = {
  name: SFSymbol
  /** The size of the letters it belongs to. It does not grow with the text by itself. */
  points: number
  /** The weight of the words beside it (regular when left out). */
  weight?: SymbolWeight | undefined
  /** Left out, it has iOS's own label colour, which does not follow the app's theme. */
  color?: ColorValue | undefined
  /** The side of the square in whose middle it stands. Left out, it is as large as it is drawn. */
  box?: number | undefined
  /** Another symbol grows in while the old one shrinks away (play and pause). */
  moves?: boolean | undefined
}
