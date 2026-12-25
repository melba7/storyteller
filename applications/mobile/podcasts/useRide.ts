// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useSyncExternalStore } from "react"
import { Alert } from "react-native"

import { readableError } from "@/modules/podcasts/nativeError"
import {
  changeRideMinutes,
  getRideMinutes,
  subscribeRideMinutes,
} from "@/modules/podcasts/rideSettings"

/** The ride length in minutes, read again when Settings changes it. */
export function useRideMinutes(): number {
  return useSyncExternalStore(subscribeRideMinutes, getRideMinutes)
}

/** Changes the ride length; a failure to save shows a message and the old one comes back. */
export function updateRideMinutes(minutes: number) {
  changeRideMinutes(minutes).catch((cause: unknown) =>
    Alert.alert("The Setting Couldn’t Be Saved", readableError(cause)),
  )
}
