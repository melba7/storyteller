// LOFI-FORK: one of the app's themes around a part of it (see docs/POLISH-DESIGN.md, FORK.md).
import { ThemeProvider, useTheme } from "expo-router"
import {
  type ComponentProps,
  type ReactNode,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react"
import { StatusBar } from "react-native"
import { ScopedTheme, Uniwind, useCSSVariable } from "uniwind"

import { isDarkTheme } from "@/modules/podcasts/theme"

// The generated uniwind-types.d.ts only lists light and dark until Metro runs with the extra
// themes from metro.config.js, so the name is cast.
type ThemeName = ComponentProps<typeof ScopedTheme>["theme"]

/**
 * Colours that are read as a value (useCSSVariable: the tab bar's icons, the top bars' titles and
 * buttons) kept those of the theme before, until the app was started again: Uniwind reads them
 * anew when a variable changes, but not when a ScopedTheme does. So a change of the theme, by the
 * listener or by the phone at sunset, is told as a change of its variables, of which there is none.
 */
function useColorsFollow(theme: string) {
  const shown = useRef(theme)
  useLayoutEffect(() => {
    if (shown.current === theme) return
    shown.current = theme
    Uniwind.updateCSSVariables(theme as ThemeName, {})
  }, [theme])
}

/** The bars iOS draws itself, light or dark and in the theme's own page and words. */
function Bars({ dark, children }: { dark: boolean; children: ReactNode }) {
  const outer = useTheme()
  const [background, foreground, line] = useCSSVariable([
    "--color-background",
    "--color-foreground",
    "--color-border",
  ]) as [string, string, string]
  const bars = useMemo(
    () => ({
      ...outer,
      dark,
      colors: {
        ...outer.colors,
        primary: foreground,
        background,
        card: background,
        text: foreground,
        border: line,
        notification: background,
      },
    }),
    [outer, dark, background, foreground, line],
  )
  return <ThemeProvider value={bars}>{children}</ThemeProvider>
}

/** Everything inside is drawn in this theme: classes, colours read as a value, bars, the clock. */
export function ThemeScope({
  name,
  children,
}: {
  name: string
  children: ReactNode
}) {
  const dark = isDarkTheme(name)
  useColorsFollow(name)
  return (
    <ScopedTheme theme={name as ThemeName}>
      <Bars dark={dark}>
        <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
        {children}
      </Bars>
    </ScopedTheme>
  )
}
