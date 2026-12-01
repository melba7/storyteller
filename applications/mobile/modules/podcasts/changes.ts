// LOFI-FORK: the podcasts section's change notice (see FORK.md).
//
// Screens read the library through hooks. After the library changes (a show added,
// refreshed or removed), whoever changed it calls notifyLibraryChanged and every
// open screen reads again.

type Listener = () => void

const listeners = new Set<Listener>()
let version = 0

/** Starts listening. Returns the function that stops. */
export function onLibraryChanged(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** How many times the library has changed since the app started. */
export function libraryVersion(): number {
  return version
}

/** How long a "soon" notice may wait, so a run of changes reaches the screens once. */
export const SOON_MS = 1000

let soonTimer: ReturnType<typeof setTimeout> | null = null

/** Tells the screens now, and drops a notice that was waiting, as this one covers it. */
export function notifyLibraryChanged(): void {
  if (soonTimer !== null) {
    clearTimeout(soonTimer)
    soonTimer = null
  }
  version += 1
  for (const listener of [...listeners]) listener()
}

/**
 * Tells the screens within a second, once, however often it is called meanwhile. For a run
 * that changes many shows one after the other, so the open screens read and draw once, not
 * once per show.
 */
export function notifyLibraryChangedSoon(): void {
  if (soonTimer !== null) return
  soonTimer = setTimeout(() => {
    soonTimer = null
    notifyLibraryChanged()
  }, SOON_MS)
}
