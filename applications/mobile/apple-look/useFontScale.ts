// LOFI-FORK: the text size set in iOS (see FORK.md).
import { useSyncExternalStore } from "react"
import { Dimensions } from "react-native"

function subscribe(tell: () => void) {
  const listening = Dimensions.addEventListener("change", tell)
  return () => listening.remove()
}

const fontScale = () => Dimensions.get("window").fontScale

/**
 * How large iOS's text is, 1 as the phone comes. React Native's `useWindowDimensions` says it too,
 * but it draws everything that asks anew for each new size of the window. With it an iPhone Duo that
 * was opened drew all four tabs once for nothing before the page got its new room.
 */
export function useFontScale(): number {
  return useSyncExternalStore(subscribe, fontScale)
}
