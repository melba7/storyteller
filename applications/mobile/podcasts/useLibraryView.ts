// LOFI-FORK: the podcasts section's screens (see FORK.md).
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useCallback, useEffect, useRef, useState } from "react"

import {
  DEFAULT_VIEW,
  type LibraryView,
  serializeLibraryView,
} from "@/modules/podcasts/libraryView"
import {
  LIBRARY_VIEW_KEY as STORAGE_KEY,
  readLibraryView,
  rememberLibraryView,
  savedLibraryView,
} from "@/modules/podcasts/libraryViewStore"

const readSaved = () => readLibraryView(AsyncStorage)

async function save(view: LibraryView): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, serializeLibraryView(view))
  } catch (cause) {
    // The choice still applies until the app closes; only keeping it failed.
    console.warn("Couldn't save the library view", cause)
  }
}

// Every screen that uses the view hears a change made by another one (the arrange screen
// switches the library to "Your order" while the library is still open underneath).
const listeners = new Set<(view: LibraryView) => void>()

/**
 * The library's layout and order, kept on the phone. The app start reads the saved choice
 * (warmUp.ts), so `view` is there at the first frame; it is null only if that read has not
 * finished, so the screen does not flash the default first. A failure to read or save
 * never breaks the screen.
 */
export function useLibraryView(): {
  view: LibraryView | null
  change: (patch: Partial<LibraryView>) => void
} {
  const [view, setView] = useState<LibraryView | null>(savedLibraryView)
  const latest = useRef<LibraryView | null>(null)

  useEffect(() => {
    const listener = (next: LibraryView) => {
      latest.current = next
      setView(next)
    }
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])

  useEffect(() => {
    let current = true
    readSaved().then((saved) => {
      // A choice made before the read finished wins.
      if (current && latest.current === null) {
        latest.current = saved
        rememberLibraryView(saved)
        setView(saved)
      }
    })
    return () => {
      current = false
    }
  }, [])

  const change = useCallback((patch: Partial<LibraryView>) => {
    const next = {
      ...(latest.current ?? savedLibraryView() ?? DEFAULT_VIEW),
      ...patch,
    }
    latest.current = next
    rememberLibraryView(next)
    for (const listener of listeners) listener(next)
    void save(next)
  }, [])

  return { view, change }
}
