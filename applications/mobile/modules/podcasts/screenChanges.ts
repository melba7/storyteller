// LOFI-FORK: the podcasts section's change notice for screens (see FORK.md).
//
// What the open screens hear of changes.ts. While the app is not in front (playing with the
// screen off, for example) the library keeps changing, but nobody looks at the screens, so
// they are not told and read nothing. When the app comes back to the front they are told
// once, if the library changed meanwhile. Listeners that are not screens (the player's
// rename listener) use changes.ts directly and hear every change.
import { libraryVersion, onLibraryChanged } from "./changes"

type Listener = () => void

const listeners = new Set<Listener>()
let active = true
let shown = libraryVersion()

function tell() {
  for (const listener of [...listeners]) listener()
}

// The one listener on changes.ts, for as long as the app runs.
onLibraryChanged(() => {
  if (!active) return
  shown = libraryVersion()
  tell()
})

/** Whether the screens are in front for this app state ("active" or one not yet known). */
export function screensActive(appState: string | null | undefined): boolean {
  return appState !== "background" && appState !== "inactive"
}

/** Says whether the app is in front. Coming back tells the screens once if the library changed. */
export function setActive(next: boolean): void {
  if (active === next) return
  active = next
  if (next && shown !== libraryVersion()) {
    shown = libraryVersion()
    tell()
  }
}

/** Starts listening. Returns the function that stops. */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The library version the screens see: it holds still while the app is not in front. */
export function getSnapshot(): number {
  return shown
}
