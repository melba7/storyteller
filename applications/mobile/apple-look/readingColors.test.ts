// LOFI-FORK: the colours made from a reading theme's paper and ink (see FORK.md).
import { describe, expect, it } from "vitest"

import { contrastBetween } from "@/modules/podcasts/artworkTint"

import { readingColors } from "./readingColors"

const THEMES = {
  Sepia: { foreground: "#6d4b40", background: "#fff9db" },
  "Crisp White": { foreground: "#000000", background: "#FFFFFF" },
  "white on black": { foreground: "#ffffff", background: "#000000" },
  "a dark green of one's own": { foreground: "#cfe8c9", background: "#14301f" },
}

describe("readingColors", () => {
  it.each(Object.entries(THEMES))(
    "keeps quiet words, links and warnings of %s at 4.5 to 1 on all it draws",
    (_, theme) => {
      const colors = readingColors(theme)
      for (const words of [
        "--color-muted-foreground",
        "--color-accent-quiet",
        "--color-primary",
        "--color-destructive",
        "--color-ad",
      ] as const)
        for (const ground of [
          "--color-background",
          "--color-secondary",
          "--color-accent",
          "--color-sheet",
          "--color-sheet-group",
        ] as const)
          expect(
            contrastBetween(colors[words]!, colors[ground]!),
            `${words} on ${ground}`,
          ).toBeGreaterThanOrEqual(4.5)
    },
  )

  it("draws a card on a dark page lighter than the page, and on a light one white on grey", () => {
    const night = readingColors({
      foreground: "#dee2e6",
      background: "#212529",
    })
    expect(night["--color-card"]).toBe("#34383c")
    expect(night["--color-grouped"]).toBe("#212529")
    const day = readingColors({ foreground: "#212529", background: "#ffffff" })
    expect(day["--color-group"]).toBe("#ffffff")
    expect(day["--color-grouped"]).toBe("#f2f2f2")
  })

  it("goes by the colours themselves: dark paper is dark, whatever it was chosen for", () => {
    const { "--color-primary": accent } = readingColors(
      THEMES["white on black"],
    )
    expect(accent).toBe("#b57bff")
  })

  it("draws with black or white where a colour is written in a way it can't read", () => {
    const colors = readingColors({
      foreground: "tomato",
      background: "#000000",
    })
    expect(colors["--color-foreground"]).toBe("#ffffff")
    expect(
      readingColors({ foreground: "#000000", background: "linen" })[
        "--color-background"
      ],
    ).toBe("#ffffff")
  })
})
