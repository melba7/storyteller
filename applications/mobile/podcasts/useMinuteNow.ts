// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useSyncExternalStore } from "react"
import { AppState } from "react-native"

import { minuteNow } from "@/modules/podcasts/sameProps"

function subscribe(tell: () => void) {
  const listening = AppState.addEventListener("change", (state) => {
    if (state === "active") tell()
  })
  return () => listening.remove()
}

const thisMinute = () => minuteNow()

/**
 * The time rounded up to the minute, for words like "5m ago". It is read again at every draw and when
 * the app comes back to the front. A component must not read the clock itself: the React Compiler keeps
 * what does not depend on anything, so the first answer would stay for as long as the page is there.
 */
export function useMinuteNow(): number {
  return useSyncExternalStore(subscribe, thisMinute)
}
