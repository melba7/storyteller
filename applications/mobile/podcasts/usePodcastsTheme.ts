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
 * The app's theme: the saved choice, the Uniwind theme name it comes to now and `setChoice` to
 * change it. The choice is kept in AsyncStorage under one key (themeStore.ts).
 */
export function usePodcastsTheme() {
  const choice = useSyncExternalStore(
    themeStore.subscribe,
    themeStore.getSnapshot,
    themeStore.getSnapshot,
  )
  // The window's look, or that of the theme this stands in, which comes to the same: the app has
  // its own light or dark only while it follows the window.
  const { theme: around } = useUniwind()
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
    isDarkTheme(around) ? "dark" : "light",
    system === "dark" || system === "light" ? system : null,
  )
  return { choice, name, dark: isDarkTheme(name), setChoice }
}

/** The status bar text colour that reads on the background of the theme around the page. */
export function useStatusBarStyle(): "light" | "dark" {
  return isDarkTheme(useUniwind().theme) ? "light" : "dark"
}
