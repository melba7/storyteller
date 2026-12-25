// LOFI-FORK: the app's symbols (see FORK.md).
import { type SymbolProps } from "./symbol.types"

/** Whether SF Symbols exist here. They only do on iOS (Symbol.ios.tsx). */
export const HAS_SYMBOLS: boolean = false

export function Symbol(_: SymbolProps): React.ReactNode {
  return null
}
