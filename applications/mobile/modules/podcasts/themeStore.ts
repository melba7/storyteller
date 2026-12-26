// LOFI-FORK: the podcasts section's theme choice (see FORK.md).
//
// One copy of the saved theme choice for the whole section, so Settings and the layout stay in
// step. The app start reads it (see warmUp.ts), so the first screen draws in the chosen
// theme instead of the default one. The storage is passed in, so tests need no phone.
import {
  DEFAULT_CHOICE,
  type ThemeChoice,
  parseChoice,
  serializeChoice,
} from "./theme"

/** The two calls of AsyncStorage that the store uses. */
export interface ThemeStorage {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
}

export const THEME_KEY = "podcasts.theme"

export function createThemeStore(storage: ThemeStorage) {
  let current: ThemeChoice = DEFAULT_CHOICE
  let loading: Promise<void> | null = null
  const listeners = new Set<() => void>()

  function set(choice: ThemeChoice) {
    current = choice
    for (const listener of [...listeners]) listener()
  }

  return {
    /** Reads the saved choice once; later calls wait for the same read. Never rejects. */
    load(): Promise<void> {
      loading ??= storage.getItem(THEME_KEY).then(
        (saved) => set(parseChoice(saved)),
        () => {}, // Unreadable: keep following the app.
      )
      return loading
    },
    getSnapshot: (): ThemeChoice => current,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    /** Shows the changed choice at once and saves it; on a failure the old one comes back. */
    change(patch: Partial<ThemeChoice>): void {
      const before = current
      set({ ...before, ...patch })
      storage
        .setItem(THEME_KEY, serializeChoice(current))
        .catch(() => set(before))
    },
  }
}
