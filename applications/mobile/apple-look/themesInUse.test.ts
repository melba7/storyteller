import { describe, expect, it } from "vitest"

import { canDeleteTheme, themesInUse } from "./themesInUse"

const theme = (name: string, isDark = false) => ({
  name,
  isDark,
  foreground: "#000000",
  background: "#ffffff",
})

const day = theme("Day")
const sepia = theme("Sepia")
const night = theme("Night", true)

describe("themesInUse", () => {
  it("keeps the chosen themes while they are there", () => {
    expect(
      themesInUse([day, sepia, night], {
        lightTheme: "Sepia",
        darkTheme: "Night",
      }),
    ).toEqual({ lightTheme: "Sepia", darkTheme: "Night" })
  })

  it("takes the first one left when the chosen theme was deleted", () => {
    expect(
      themesInUse([day, night], { lightTheme: "Sepia", darkTheme: "Night" }),
    ).toEqual({ lightTheme: "Day", darkTheme: "Night" })
  })

  it("does not keep a light theme that became a dark one", () => {
    expect(
      themesInUse([day, theme("Sepia", true), night], {
        lightTheme: "Sepia",
        darkTheme: "Night",
      }),
    ).toEqual({ lightTheme: "Day", darkTheme: "Night" })
  })
})

describe("canDeleteTheme", () => {
  it("keeps the last light and the last dark theme", () => {
    expect(canDeleteTheme([day, sepia, night], sepia)).toBe(true)
    expect(canDeleteTheme([day, sepia, night], night)).toBe(false)
    expect(canDeleteTheme([day, night], day)).toBe(false)
  })
})
