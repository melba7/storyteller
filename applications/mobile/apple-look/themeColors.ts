// LOFI-FORK: the app's colours in light and dark (see FORK.md).
import { Uniwind } from "uniwind"

import { type Preferences } from "@/database/preferencesTypes"

import { cardColor } from "./cardColor"

type Look = "light" | "dark"
type Chosen = Pick<Preferences, "colorThemes" | "lightTheme" | "darkTheme">

/** The theme the listener chose for light or for dark. */
export const themeFor = (look: Look, chosen: Chosen | undefined) =>
  chosen?.colorThemes.find(
    ({ name }) =>
      name === (look === "dark" ? chosen.darkTheme : chosen.lightTheme),
  )

/**
 * Gives light and dark each the colours of the theme chosen for it. The app's own listener does
 * this only for the one on screen. So when that changed, in the settings or by the phone itself
 * at sunset, the app had other colours than its theme until it was started again.
 */
export function colorLightAndDark(now: Chosen, before?: Chosen) {
  for (const look of ["light", "dark"] as const) {
    const theme = themeFor(look, now)
    const old = themeFor(look, before)
    if (!theme) continue
    const { background, foreground } = theme
    if (old?.background === background && old.foreground === foreground)
      continue

    Uniwind.updateCSSVariables(look, {
      "--color-background": background,
      "--color-foreground": foreground,
      "--color-card": cardColor(theme, look === "dark"),
      "--color-card-foreground": foreground,
      "--color-secondary-foreground": foreground,
      "--color-secondary": `${foreground}19`,
      "--color-border": `${foreground}38`,
      "--color-input": `${foreground}38`,
    })
  }
}
