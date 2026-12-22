// LOFI-FORK: which colour themes are in use, for the custom themes page (see FORK.md).
import {
  type ColorTheme,
  defaultPreferences,
} from "@/database/preferencesTypes"

type Chosen = { lightTheme: string; darkTheme: string }

function stillOfItsKind(themes: ColorTheme[], name: string, isDark: boolean) {
  const kind = themes.filter((theme) => theme.isDark === isDark)
  return (kind.find((theme) => theme.name === name) ?? kind[0])?.name
}

/**
 * The light and the dark theme to use with these themes: the chosen one while it is there and of
 * its kind, else the first one of that kind.
 */
export function themesInUse(themes: ColorTheme[], chosen: Chosen): Chosen {
  return {
    lightTheme:
      stillOfItsKind(themes, chosen.lightTheme, false) ??
      defaultPreferences.lightTheme,
    darkTheme:
      stillOfItsKind(themes, chosen.darkTheme, true) ??
      defaultPreferences.darkTheme,
  }
}

/** Whether a theme can be deleted: one light and one dark theme always stay. */
export function canDeleteTheme(themes: ColorTheme[], theme: ColorTheme) {
  return themes.some(
    (other) => other.name !== theme.name && other.isDark === theme.isDark,
  )
}
