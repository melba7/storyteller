// LOFI-FORK: the app's symbols (see FORK.md).
import { type SymbolProps } from "./symbol.types"

/** Whether SF Symbols exist here. They only do on iOS (AppleSymbol.ios.tsx). */
export const HAS_SYMBOLS: boolean = false

// Not called `Symbol`: the React Compiler's code asks JavaScript's own `Symbol` in every file.
export function AppleSymbol(_: SymbolProps): React.ReactNode {
  return null
}
