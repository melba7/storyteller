// LOFI-FORK: what the pages one does not see wait for (see FORK.md).
import { useIsFocused } from "expo-router"
import { useDeferredValue } from "react"

/**
 * `value` for the page one sees. The pages behind it (the other tabs, the pages under the top one)
 * take a new value a moment later, once the one in front is drawn. An iPhone Duo that was opened
 * showed the closed phone's page for up to a second, because all of them were laid out for the new
 * window at once.
 */
export function useWhenSeen<T>(value: T): T {
  const seen = useIsFocused()
  const later = useDeferredValue(value)
  return seen ? value : later
}
