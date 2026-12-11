// LOFI-FORK: the podcasts section's Home (see FORK.md).
//
// The one copy of "is the phone offline". Swift watches the network (PodcastNetwork) and tells
// us: one function at the start, one event after, sent only when a change has held for about two
// seconds. Without the native module (tests, Android) the phone counts as connected.

/** The part of the native module this store uses. */
export type ConnectionSource = {
  hasConnection(): Promise<boolean>
  addListener(
    event: "onConnectionChange",
    listener: (event: { connected: boolean }) => void,
  ): { remove(): void }
}

let offline = false
/** How many times the connection came back after being lost. */
let returns = 0
let started = false
/** An event came in, so the first answer of the function may be older and is not used. */
let heard = false
const listeners = new Set<() => void>()

function set(connected: boolean) {
  const next = !connected
  if (next === offline) return
  if (offline && !next) returns += 1
  offline = next
  for (const listener of [...listeners]) listener()
}

/** Starts following the native connection state; once only. A null source stays connected. */
export function startConnection(source: ConnectionSource | null) {
  if (started || !source) return
  started = true
  source.addListener("onConnectionChange", (event) => {
    heard = true
    set(event.connected)
  })
  source.hasConnection().then(
    (connected) => {
      if (!heard) set(connected)
    },
    () => {},
  )
}

export function isOffline(): boolean {
  return offline
}

/** How many times the connection has come back, so a caller can tell whether it did meanwhile. */
export function connectionReturns(): number {
  return returns
}

export function subscribeConnection(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Puts the store back to its first state. For tests only. */
export function resetConnectionForTest() {
  offline = false
  returns = 0
  started = false
  heard = false
  listeners.clear()
}
