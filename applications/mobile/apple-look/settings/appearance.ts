// LOFI-FORK: what the page Appearance shows and saves (see docs/POLISH-DESIGN.md, FORK.md).
//
// The saved choice (modules/podcasts/theme.ts) is older than this page and stays as it is. Its mode
// "app" is what the app starts with: light or dark as the books' own setting says. Nothing is
// written until something is chosen here.
import { THEMES, type ThemeChoice, isDarkTheme } from "@/modules/podcasts/theme"

export type Look = "automatic" | "light" | "dark"

/** The books' setting: always light, always dark, or as the phone is. */
export type DarkMode = boolean | "auto"

export const LOOKS: readonly { id: Look; label: string }[] = [
  { id: "automatic", label: "Automatic" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
]

export function lookOf(choice: ThemeChoice, darkMode: DarkMode): Look {
  if (choice.mode === "ios") return "automatic"
  if (choice.mode === "theme")
    return isDarkTheme(choice.theme) ? "dark" : "light"
  if (darkMode === "auto") return "automatic"
  return darkMode ? "dark" : "light"
}

/** The theme for light and the one for dark, as the app shows them now. */
export function themePair(choice: ThemeChoice): {
  light: string
  dark: string
} {
  if (choice.mode === "app") return { light: "light", dark: "dark" }
  const { theme, lightTheme: light, darkTheme: dark } = choice
  if (choice.mode === "ios") return { light, dark }
  return isDarkTheme(theme) ? { light, dark: theme } : { light: theme, dark }
}

function saved(look: Look, pair: { light: string; dark: string }): ThemeChoice {
  return {
    mode: look === "automatic" ? "ios" : "theme",
    theme: look === "light" ? pair.light : pair.dark,
    lightTheme: pair.light,
    darkTheme: pair.dark,
  }
}

/** Light, dark or as the phone is, with the themes that are already chosen. */
export function withLook(choice: ThemeChoice, look: Look): ThemeChoice {
  return saved(look, themePair(choice))
}

/** Another theme. It belongs to light or to dark, so the look stays as it is. */
export function withTheme(
  choice: ThemeChoice,
  darkMode: DarkMode,
  id: string,
): ThemeChoice {
  const pair = themePair(choice)
  return saved(
    lookOf(choice, darkMode),
    isDarkTheme(id) ? { ...pair, dark: id } : { ...pair, light: id },
  )
}

/** The themes there are pictures of, for light, for dark, or for both one after the other. */
export function themesFor(look: Look): { dark: boolean; ids: string[] }[] {
  const of = (dark: boolean) => ({
    dark,
    ids: THEMES.filter((theme) => theme.dark === dark).map(({ id }) => id),
  })
  if (look === "automatic") return [of(false), of(true)]
  return [of(look === "dark")]
}

/** What the row in Settings says: "Automatic", or the name of the one theme. */
export function appearanceValue(choice: ThemeChoice, darkMode: DarkMode) {
  const look = lookOf(choice, darkMode)
  if (look === "automatic") return "Automatic"
  const id = themePair(choice)[look]
  return THEMES.find((theme) => theme.id === id)?.name ?? "Automatic"
}
