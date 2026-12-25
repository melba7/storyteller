// LOFI-FORK: what the Settings page Reading shows (see FORK.md).
import { describe, expect, it } from "vitest"

import { readerMarks } from "@/apple-look/reader/markColors"
import { defaultPreferences } from "@/database/preferencesTypes"

import { fontNames, markColor, pageTheme } from "./reading"

describe("the page Reading", () => {
  it("shows the page as a book has it now", () => {
    const { colorThemes } = defaultPreferences
    expect(pageTheme(defaultPreferences, false)?.name).toBe("Day")
    expect(pageTheme(defaultPreferences, true)?.name).toBe("Night")
    const always = { ...defaultPreferences, lightTheme: "Sepia" }
    expect(pageTheme({ ...always, darkMode: false }, true)?.name).toBe("Sepia")
    expect(pageTheme({ ...always, darkMode: true }, false)?.name).toBe("Night")
    // A theme that is gone: the first of its kind, as the reader takes it.
    expect(
      pageTheme({ ...defaultPreferences, lightTheme: "gone" }, false),
    ).toBe(colorThemes[0])
  })

  it("offers the app's fonts first and then one's own", () => {
    expect(fontNames(defaultPreferences)).toEqual(["Literata", "OpenDyslexic"])
    expect(
      fontNames({
        customFonts: [{ name: "Bookerly", filename: "b.ttf", type: "ttf" }],
      }),
    ).toEqual(["Literata", "OpenDyslexic", "Bookerly"])
  })

  it("marks a sentence with any saved colour, also the first one, which is a name", () => {
    const [day] = defaultPreferences.colorThemes
    const yellow = markColor("yellow", day)
    expect(yellow).toBe(readerMarks("yellow", day!).spoken.ground)
    expect(markColor("#00aaff", day)).toBe(
      readerMarks("#00aaff", day!).spoken.ground,
    )
    // A name that is none of ours is drawn as the first colour, in the reader too.
    expect(markColor("tomato", day)).toBe(yellow)
  })
})
