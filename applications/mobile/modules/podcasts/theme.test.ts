// LOFI-FORK: the podcasts section's themes (see FORK.md).
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { readingColors } from "@/apple-look/readingColors"
import { choiceOn, colorHex, sheetPill } from "@/apple-look/tone"
import { defaultPreferences } from "@/database/preferencesTypes"

import { contrastBetween } from "./artworkTint"
import {
  DEFAULT_CHOICE,
  EXTRA_THEME_IDS,
  READER_THEMES,
  THEMES,
  isDarkTheme,
  parseChoice,
  readerThemeName,
  resolveThemeName,
  serializeChoice,
  windowLook,
} from "./theme"

const root = join(__dirname, "../..")

describe("parseChoice", () => {
  it("gives the default for nothing, rubbish and non-objects", () => {
    expect(parseChoice(null)).toEqual(DEFAULT_CHOICE)
    expect(parseChoice("not json")).toEqual(DEFAULT_CHOICE)
    expect(parseChoice("42")).toEqual(DEFAULT_CHOICE)
    expect(parseChoice("null")).toEqual(DEFAULT_CHOICE)
  })

  it("follows the app by default", () => {
    expect(DEFAULT_CHOICE.mode).toBe("app")
  })

  it("round-trips a saved choice", () => {
    const choice = {
      mode: "ios" as const,
      theme: "pod-forest",
      lightTheme: "pod-paper",
      darkTheme: "pod-midnight",
    }
    expect(parseChoice(serializeChoice(choice))).toEqual(choice)
  })

  it("replaces unknown names and wrong kinds field by field", () => {
    const saved = JSON.stringify({
      mode: "ios",
      theme: "neon",
      lightTheme: "dark",
      darkTheme: "light",
    })
    expect(parseChoice(saved)).toEqual({
      ...DEFAULT_CHOICE,
      mode: "ios",
    })
    expect(parseChoice(JSON.stringify({ mode: "sideways" })).mode).toBe("app")
  })
})

describe("resolveThemeName", () => {
  const base = { ...DEFAULT_CHOICE, theme: "pod-midnight" }

  it("follows the app's own light or dark", () => {
    expect(resolveThemeName({ ...base, mode: "app" }, "dark", "light")).toBe(
      "dark",
    )
    expect(resolveThemeName({ ...base, mode: "app" }, "light", "dark")).toBe(
      "light",
    )
  })

  it("uses the picked theme whatever the schemes are", () => {
    expect(resolveThemeName({ ...base, mode: "theme" }, "light", "light")).toBe(
      "pod-midnight",
    )
  })

  it("follows iOS with the picked light and dark themes", () => {
    const choice = {
      mode: "ios" as const,
      theme: "dark",
      lightTheme: "pod-paper",
      darkTheme: "pod-black",
    }
    expect(resolveThemeName(choice, "light", "dark")).toBe("pod-black")
    expect(resolveThemeName(choice, "dark", "light")).toBe("pod-paper")
  })

  it("falls back to the app's scheme when iOS says nothing", () => {
    const choice = { ...DEFAULT_CHOICE, mode: "ios" as const }
    expect(resolveThemeName(choice, "dark", null)).toBe(choice.darkTheme)
    expect(resolveThemeName(choice, "light", undefined)).toBe(choice.lightTheme)
  })
})

describe("windowLook", () => {
  const paper = {
    ...DEFAULT_CHOICE,
    mode: "theme" as const,
    theme: "pod-paper",
  }

  it("follows iOS wherever the app or the reader has to know what iOS says", () => {
    expect(windowLook(DEFAULT_CHOICE, "auto")).toBe("system")
    expect(windowLook({ ...DEFAULT_CHOICE, mode: "ios" }, true)).toBe("system")
    expect(windowLook(paper, "auto")).toBe("system")
  })

  it("is the look of the app's theme otherwise, not the reader's", () => {
    expect(windowLook(DEFAULT_CHOICE, true)).toBe("dark")
    expect(windowLook(DEFAULT_CHOICE, false)).toBe("light")
    expect(windowLook(paper, true)).toBe("light")
    expect(windowLook({ ...paper, theme: "pod-forest" }, false)).toBe("dark")
  })
})

describe("readerThemeName", () => {
  it("goes by the setting for reading, and by iOS only when that says so", () => {
    expect(readerThemeName(true, "light")).toBe("reader-dark")
    expect(readerThemeName(false, "dark")).toBe("reader-light")
    expect(readerThemeName("auto", "dark")).toBe("reader-dark")
    expect(readerThemeName("auto", "light")).toBe("reader-light")
    expect(readerThemeName("auto", null)).toBe("reader-light")
  })
})

describe("the theme list", () => {
  it("knows which themes are dark", () => {
    expect(isDarkTheme("light")).toBe(false)
    expect(isDarkTheme("pod-paper")).toBe(false)
    expect(isDarkTheme("dark")).toBe(true)
    expect(isDarkTheme("pod-black")).toBe(true)
    expect(isDarkTheme("pod-forest")).toBe(true)
    expect(isDarkTheme(READER_THEMES.dark)).toBe(true)
    expect(isDarkTheme(READER_THEMES.light)).toBe(false)
  })

  it("has true black for Extra Dark", () => {
    const black = THEMES.find((theme) => theme.id === "pod-black")
    expect(black?.swatch.background).toBe("#000000")
  })

  it("has a swatch with real colours and a unique id and name each", () => {
    expect(new Set(THEMES.map((theme) => theme.id)).size).toBe(THEMES.length)
    expect(new Set(THEMES.map((theme) => theme.name)).size).toBe(THEMES.length)
    for (const theme of THEMES) {
      expect(theme.swatch.background).toMatch(/^#[0-9a-f]{6}$/)
      expect(theme.swatch.accent).toMatch(/^#[0-9a-f]{6}$/)
    }
  })
})

describe("the style files", () => {
  const css = readFileSync(join(root, "podcasts/themes.css"), "utf8")
  const global = readFileSync(join(root, "global.css"), "utf8")
  const metro = readFileSync(join(root, "metro.config.js"), "utf8")
  const added = [...EXTRA_THEME_IDS, ...Object.values(READER_THEMES)]
  const all = ["light", "dark", ...added]

  /** The variables of a theme, from the last `@variant <id> { ... }`: the one that wins. */
  function variables(id: string): Record<string, string> {
    const source = added.includes(id) ? css : global
    const start = source.lastIndexOf(`@variant ${id} {`)
    expect(start, id).toBeGreaterThan(-1)
    const block = source.slice(start, source.indexOf("}", start))
    return Object.fromEntries(
      [...block.matchAll(/(--[a-z-]+):\s*([^;]+);/g)].map((match) => [
        match[1]!,
        match[2]!,
      ]),
    )
  }
  const value = (id: string, name: string) =>
    variables(id)[`--color-${name}`] ?? ""

  it("declares every theme with the same variables", () => {
    const expected = Object.keys(variables("dark")).sort()
    expect(expected.length).toBeGreaterThan(25)
    for (const id of all)
      expect(Object.keys(variables(id)).sort(), id).toEqual(expected)
  })

  it("draws each swatch in its theme's own background and accent", () => {
    for (const theme of THEMES) {
      expect(value(theme.id, "background")).toBe(theme.swatch.background)
      expect(value(theme.id, "primary")).toBe(theme.swatch.accent)
    }
  })

  it("has Day's and Night's colours in the reader until the listener's own are there", () => {
    const [day, night] = [
      defaultPreferences.lightTheme,
      defaultPreferences.darkTheme,
    ].map((name) =>
      defaultPreferences.colorThemes.find((theme) => theme.name === name),
    )
    expect(variables(READER_THEMES.light)).toEqual(readingColors(day!))
    expect(variables(READER_THEMES.dark)).toEqual(readingColors(night!))
  })

  /** Everything small words stand on. */
  const GROUNDS = [
    "background",
    "card",
    "popover",
    "secondary",
    "accent",
    "input",
    "grouped",
    "group",
    "sheet",
    "sheet-group",
  ]
  /** The words, with what they are drawn on. */
  const WORDS: Record<string, string[]> = {
    foreground: GROUNDS,
    "muted-foreground": GROUNDS,
    primary: GROUNDS,
    link: GROUNDS,
    destructive: GROUNDS,
    ad: GROUNDS,
    "accent-quiet": ["accent"],
    "card-foreground": ["card"],
    "popover-foreground": ["popover"],
    "secondary-foreground": ["secondary"],
    "accent-foreground": ["accent"],
    "primary-foreground": ["primary"],
    "primary-fill-foreground": ["primary-fill"],
  }

  it.each(all)(
    "keeps all words of %s at 4.5 to 1 on what they stand on",
    (id) => {
      const colors = variables(id)
      const faint = Object.entries(WORDS).flatMap(([words, grounds]) =>
        grounds
          .map((ground) => ({
            pair: `${words} on ${ground}`,
            contrast: contrastBetween(
              colors[`--color-${words}`]!,
              colors[`--color-${ground}`]!,
            ),
          }))
          .filter(({ contrast }) => contrast < 4.5),
      )
      expect(faint).toEqual([])
    },
  )

  const ownThemes = THEMES.map(({ id }) => id)
  it.each(ownThemes)("lets the filled pill of %s stand out", (id) => {
    for (const ground of ["background", "grouped", "sheet"])
      expect(
        contrastBetween(value(id, "primary-fill"), value(id, ground)),
        ground,
      ).toBeGreaterThanOrEqual(3)
  })

  it.each(all)("lets a pill on a sheet of %s be seen and read", (id) => {
    const [sheet, group] = [value(id, "sheet"), value(id, "sheet-group")]
    const pill = `#${sheetPill(sheet, group)
      .match(/\d+/g)!
      .map((part) => Number(part).toString(16).padStart(2, "0"))
      .join("")}`
    expect([sheet, group]).not.toContain(pill)
    expect(contrastBetween(value(id, "foreground"), pill)).toBeGreaterThan(4.5)
    // A symbol in the accent, for which 3 to 1 is enough
    expect(contrastBetween(value(id, "primary"), pill)).toBeGreaterThan(3)
  })

  it.each(all)("shows which word of a choice is chosen in %s", (id) => {
    const [sheet, group] = [value(id, "sheet"), value(id, "sheet-group")]
    const words = {
      ink: value(id, "foreground"),
      quiet: value(id, "muted-foreground"),
    }
    const page = {
      page: value(id, "background"),
      card: value(id, "secondary"),
      pill: value(id, "accent"),
    }
    const inSheet = { page: sheet, card: group, pill: sheetPill(sheet, group) }
    for (const ground of [page, inSheet]) {
      const choice = choiceOn({ ...words, ...ground })
      const [track, part] = [colorHex(choice.track), colorHex(choice.part)]
      const chosen = colorHex(choice.ink)
      expect(contrastBetween(colorHex(choice.word), track)).toBeGreaterThan(4.5)
      expect(contrastBetween(chosen, part)).toBeGreaterThan(4.5)
      // The part comes from under another word, so its own stands on the track for a moment.
      expect(contrastBetween(chosen, track)).toBeGreaterThan(4.5)
      // On a light page a white part has a shadow around it, as iOS's.
      expect(contrastBetween(part, track)).toBeGreaterThan(
        choice.shadow ? 1.1 : 1.5,
      )
    }
  })

  it("is pulled in by global.css and listed in the metro config", () => {
    expect(global).toMatch(/@import "\.\/podcasts\/themes\.css";/)
    for (const id of added) expect(metro).toContain(`"${id}"`)
  })
})
