// LOFI-FORK: what the page Appearance shows and saves (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  DEFAULT_CHOICE,
  type ThemeChoice,
  resolveThemeName,
} from "@/modules/podcasts/theme"

import {
  type DarkMode,
  LOOKS,
  appearanceValue,
  lookOf,
  themePair,
  themesFor,
  withLook,
  withTheme,
} from "./appearance"

/** The theme one sees with iOS in light and in dark. */
function seen(choice: ThemeChoice, darkMode: DarkMode) {
  return (["light", "dark"] as const).map((system) =>
    resolveThemeName(
      choice,
      darkMode === "auto" ? system : darkMode ? "dark" : "light",
      system,
    ),
  )
}

const CHOICES: ThemeChoice[] = [
  DEFAULT_CHOICE,
  { ...DEFAULT_CHOICE, lightTheme: "pod-paper", darkTheme: "pod-forest" },
  {
    mode: "ios",
    theme: "dark",
    lightTheme: "pod-paper",
    darkTheme: "pod-black",
  },
  {
    mode: "theme",
    theme: "pod-midnight",
    lightTheme: "light",
    darkTheme: "dark",
  },
  { mode: "theme", theme: "pod-paper", lightTheme: "light", darkTheme: "dark" },
]
const DARK_MODES: DarkMode[] = ["auto", false, true]

describe("the page Appearance", () => {
  it("shows the look the app has, also before anything was ever chosen", () => {
    expect(lookOf(DEFAULT_CHOICE, "auto")).toBe("automatic")
    expect(lookOf(DEFAULT_CHOICE, true)).toBe("dark")
    expect(lookOf(DEFAULT_CHOICE, false)).toBe("light")
    expect(appearanceValue(DEFAULT_CHOICE, "auto")).toBe("Automatic")
    expect(appearanceValue(CHOICES[3]!, "auto")).toBe("Midnight")
  })

  it("changes nothing on the screen when the look it shows is chosen again", () => {
    for (const choice of CHOICES)
      for (const darkMode of DARK_MODES) {
        const same = withLook(choice, lookOf(choice, darkMode))
        expect(seen(same, darkMode)).toEqual(seen(choice, darkMode))
      }
  })

  it("keeps the theme of the other look for the way back", () => {
    const dark = withLook(CHOICES[2]!, "dark")
    expect(seen(dark, "auto")).toEqual(["pod-black", "pod-black"])
    expect(seen(withLook(dark, "light"), "auto")).toEqual([
      "pod-paper",
      "pod-paper",
    ])
    expect(seen(withLook(dark, "automatic"), "auto")).toEqual([
      "pod-paper",
      "pod-black",
    ])
  })

  it("shows a theme that is chosen, and stays in its look", () => {
    for (const choice of CHOICES)
      for (const darkMode of DARK_MODES) {
        const look = lookOf(choice, darkMode)
        for (const { dark, ids } of themesFor(look))
          for (const id of ids) {
            const next = withTheme(choice, darkMode, id)
            expect(lookOf(next, darkMode)).toBe(look)
            expect(themePair(next)[dark ? "dark" : "light"]).toBe(id)
            expect(seen(next, darkMode)).toContain(id)
          }
      }
  })

  it("has a picture of every theme", () => {
    const ids = LOOKS.flatMap(({ id }) =>
      themesFor(id).flatMap((group) => group.ids),
    )
    expect(new Set(ids)).toEqual(
      new Set([
        "light",
        "dark",
        "pod-black",
        "pod-midnight",
        "pod-paper",
        "pod-forest",
      ]),
    )
  })
})
