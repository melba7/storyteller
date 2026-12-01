// LOFI-FORK: the podcasts section's themes (see FORK.md).
import { useCallback, useEffect, useSyncExternalStore } from "react"
import { useColorScheme } from "react-native"
import { useUniwind } from "uniwind"

import {
  type ThemeChoice,
  isDarkTheme,
  resolveThemeName,
} from "@/modules/podcasts/theme"
import { themeStore } from "@/modules/podcasts/themeInstance"

/**
 * The Podcasts section's theme: the saved choice, the Uniwind theme name it comes to now and
 * `setChoice` to change it. The choice is kept in AsyncStorage under one key (themeStore.ts).
 */
export function usePodcastsTheme() {
  const choice = useSyncExternalStore(
    themeStore.subscribe,
    themeStore.getSnapshot,
    themeStore.getSnapshot,
  )
  // The rest of the app's light or dark. Only meaningful above the section's wrapper, which is
  // where the name is used; Profile below it only needs the choice.
  const { theme: app } = useUniwind()
  const system = useColorScheme()

  // The app start already reads the saved choice (warmUp.ts); this is the fallback.
  useEffect(() => {
    void themeStore.load()
  }, [])

  const setChoice = useCallback(
    (patch: Partial<ThemeChoice>) => themeStore.change(patch),
    [],
  )

  const name = resolveThemeName(
    choice,
    app === "dark" ? "dark" : "light",
    system === "dark" || system === "light" ? system : null,
  )
  return { choice, name, dark: isDarkTheme(name), setChoice }
}

/** The status bar text colour that reads on the Podcasts theme's background. */
export function useStatusBarStyle(): "light" | "dark" {
  return usePodcastsTheme().dark ? "light" : "dark"
}
