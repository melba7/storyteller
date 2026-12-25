// LOFI-FORK: what Profile's page Reading shows (see FORK.md).
import { type ColorTheme, type Preferences } from "@/database/preferencesTypes"

/**
 * The face a font's name is drawn with. iOS knows a font of the app by the name in the font, Android
 * by the name of its file.
 */
export function fontFace(name: string): string {
  if (name === "Literata")
    return process.env.EXPO_OS === "ios"
      ? "Literata-Medium"
      : "Literata_500Medium"
  if (name === "OpenDyslexic") return "OpenDyslexic-Regular"
  return name
}

/** The app's own two fonts and the listener's. */
export function fontNames({
  customFonts,
}: Pick<Preferences, "customFonts">): string[] {
  return ["Literata", "OpenDyslexic", ...customFonts.map(({ name }) => name)]
}

/** The theme the pages of a book have now, with the phone in light or in dark. */
export function pageTheme(
  {
    darkMode,
    lightTheme,
    darkTheme,
    colorThemes,
  }: Pick<Preferences, "darkMode" | "lightTheme" | "darkTheme" | "colorThemes">,
  systemIsDark: boolean,
): ColorTheme | undefined {
  const dark = darkMode === "auto" ? systemIsDark : darkMode
  return (
    colorThemes.find(({ name }) => name === (dark ? darkTheme : lightTheme)) ??
    colorThemes.find(({ isDark }) => isDark === dark)
  )
}

/** The marked sentence's colour as the reader draws it: thin, so that the words stay readable. */
export function markColor(color: string): string {
  const hex = color === "yellow" ? "#FFFF00" : color
  return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}4D` : hex
}
