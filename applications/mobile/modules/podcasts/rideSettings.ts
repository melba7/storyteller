// LOFI-FORK: the podcasts section's ride length (see FORK.md).
//
// The ride length in minutes, kept in AsyncStorage like the automatic downloads' settings (no
// database change). One copy is shared by Settings, Home and Up Next. A failure to read gives
// the default; a failure to save puts the old value back and is reported.
import AsyncStorage from "@react-native-async-storage/async-storage"

import { DEFAULT_RIDE_MINUTES, parseRideMinutes } from "./ready"

const RIDE_KEY = "podcasts.rideMinutes"

let current = DEFAULT_RIDE_MINUTES
let started = false
/** The listener chose a length, so a first read that answers after it is not used. */
let chosen = false
const listeners = new Set<() => void>()

function publish(next: number) {
  current = next
  for (const listener of [...listeners]) listener()
}

function start() {
  if (started) return
  started = true
  AsyncStorage.getItem(RIDE_KEY).then(
    (saved) => {
      if (!chosen) publish(parseRideMinutes(saved))
    },
    () => {
      started = false
    },
  )
}

export function getRideMinutes(): number {
  start()
  return current
}

export function subscribeRideMinutes(listener: () => void): () => void {
  start()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Shows the new length at once and saves it; on a failure the old one comes back. */
export async function changeRideMinutes(minutes: number): Promise<void> {
  const before = current
  chosen = true
  publish(minutes)
  try {
    await AsyncStorage.setItem(RIDE_KEY, String(minutes))
  } catch (cause) {
    publish(before)
    throw cause
  }
}
