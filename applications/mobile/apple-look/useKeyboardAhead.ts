// LOFI-FORK: the keyboard is made ready where one types, not while the app starts (see FORK.md).
import { useIsFocused } from "expo-router"
import { useEffect } from "react"
import { KeyboardController } from "react-native-keyboard-controller"

/** The page stands by then, and no finger has gone from the tab to the field yet. */
const AFTER_MS = 400

/**
 * iOS builds its keyboard when one first types, which holds everything up for some tenths of a
 * second. A page with a search field has it built a moment after it came. The keyboard library does
 * it by itself as soon as it is mounted (`preload`), and the first page of every start waited for
 * that; app/_layout.tsx tells it not to. It is built once, a second call does nothing.
 */
export function useKeyboardAhead(): void {
  const seen = useIsFocused()
  useEffect(() => {
    if (!seen) return
    const wait = setTimeout(() => KeyboardController.preload(), AFTER_MS)
    return () => clearTimeout(wait)
  }, [seen])
}
