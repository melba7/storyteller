// LOFI-FORK: what the pages one does not see wait for (see FORK.md).
import { useIsFocused } from "expo-router"
import { createContext, use, useDeferredValue } from "react"

/** True around what stands below a page's first screen. */
export const BelowFirstScreen = createContext(false)

/**
 * `value` for the page one sees. The pages behind it (the other tabs, the pages under the top one)
 * and what stands below its first screen take a new value a moment later, once the rest is drawn.
 * An iPhone Duo that was opened showed the closed phone's page for up to a second, because all of
 * them were laid out for the new window at once. `others` is what they wait for, if it is not the
 * same.
 */
export function useWhenSeen<T>(value: T, others = value): T {
  const seen = useIsFocused()
  const below = use(BelowFirstScreen)
  const later = useDeferredValue(others)
  return seen && !below ? value : later
}
