// LOFI-FORK: the colours of the reading themes, and the look of the app's window (see FORK.md).
import { Uniwind } from "uniwind"

import { type Preferences } from "@/database/preferencesTypes"
import { READER_THEMES, windowLook } from "@/modules/podcasts/theme"
import { themeStore } from "@/modules/podcasts/themeInstance"

import { readingColors } from "./readingColors"

type Look = "light" | "dark"
type Chosen = Pick<Preferences, "colorThemes" | "lightTheme" | "darkTheme">

/** The reading theme the listener chose for light or for dark. */
export const themeFor = (look: Look, chosen: Chosen | undefined) =>
  chosen?.colorThemes.find(
    ({ name }) =>
      name === (look === "dark" ? chosen.darkTheme : chosen.lightTheme),
  )

/**
 * Gives the reader's light and dark each the colours of the reading theme chosen for it. Both are
 * kept right, because the phone itself can change between them at any time. The app around the
 * reader is not touched: it has colours of its own (global.css, podcasts/themes.css).
 */
export function colorReader(now: Chosen, before?: Chosen) {
  for (const look of ["light", "dark"] as const) {
    const theme = themeFor(look, now)
    const old = themeFor(look, before)
    if (!theme) continue
    const { background, foreground } = theme
    if (old?.background === background && old.foreground === foreground)
      continue
    // The generated types only list light and dark until Metro has run with the extra themes.
    Uniwind.updateCSSVariables(
      READER_THEMES[look] as Look,
      readingColors(theme),
    )
  }
}

/** Has iOS draw the app's window light, dark or as the phone is, by both of the settings for it. */
export function lookOfWindow({ darkMode }: Pick<Preferences, "darkMode">) {
  Uniwind.setTheme(windowLook(themeStore.getSnapshot(), darkMode))
}
