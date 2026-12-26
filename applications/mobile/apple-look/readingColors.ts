// LOFI-FORK: all the colours of a reading theme (see docs/POLISH-DESIGN.md, FORK.md).
//
// A reading theme (Day, Night, Sepia or one of Mo's own) has two colours: the paper and the ink. The
// page and its sheets also need cards, lines, quiet words, buttons and a colour for what can be
// tapped. They are made here from the two, so that words keep 4.5 to 1 whatever the theme is.
import {
  blendOver,
  contrastBetween,
  luminanceOf,
} from "@/modules/podcasts/artworkTint"

export type ThemeVariables = Record<`--color-${string}`, string>

/** Small words need this much contrast. */
const WORDS = 4.5
const HEX = /^#[0-9a-f]{6}$/i

/** How much ink is in each surface. A dark page needs larger steps to be seen. */
const STEPS = {
  light: { card: 0.06, pill: 0.09, line: 0.14, ring: 0.24 },
  dark: { card: 0.1, pill: 0.17, line: 0.2, ring: 0.28 },
}

/** The app's own colours for what can be tapped, for ads and for deleting. */
const APP = {
  light: { primary: "#7223d8", ad: "#8a5a00", destructive: "#c4281c" },
  dark: { primary: "#b57bff", ad: "#ffd166", destructive: "#ff6961" },
}

/** The filled button: white words on purple, on any page. */
export const FILL = { light: "#7223d8", dark: "#8e4bea" }

/** `color` with as much ink in it as it takes to be read on every one of the `grounds`. */
function readable(color: string, ink: string, grounds: string[]): string {
  for (let share = 0; share < 1; share += 0.05) {
    const mixed = blendOver(ink, color, share)
    if (grounds.every((ground) => contrastBetween(mixed, ground) >= WORDS))
      return mixed
  }
  return ink
}

/** The part of the colour's six digits, in small letters; a colour written another way is black. */
const six = (color: string, instead: string) => {
  const digits = color.trim().slice(0, 7).toLowerCase()
  return HEX.test(digits) ? digits : instead
}

/** The variables of the Uniwind theme that has these two colours. */
export function readingColors(theme: {
  background: string
  foreground: string
}): ThemeVariables {
  const paper = six(theme.background, "#ffffff")
  const ink = six(
    theme.foreground,
    luminanceOf(paper) > 0.18 ? "#000000" : "#ffffff",
  )
  const look = luminanceOf(paper) < luminanceOf(ink) ? "dark" : "light"
  const dark = look === "dark"
  const step = STEPS[look]
  const card = blendOver(ink, paper, step.card)
  const pill = blendOver(ink, paper, step.pill)
  // The surface that is nearest to the ink: what can be read there can be read on all of them.
  const grounds = [paper, card, pill]
  const quiet = (share: number) =>
    readable(blendOver(ink, paper, share), ink, grounds)
  const { primary, ad, destructive } = APP[look]
  const accent = readable(primary, ink, grounds)
  return {
    "--color-background": paper,
    "--color-foreground": ink,
    "--color-card": dark ? card : paper,
    "--color-card-foreground": ink,
    "--color-popover": dark ? card : paper,
    "--color-popover-foreground": ink,
    "--color-primary": accent,
    "--color-primary-foreground":
      contrastBetween("#ffffff", accent) >= WORDS ? "#ffffff" : "#000000",
    "--color-primary-fill": FILL[look],
    "--color-primary-fill-foreground": "#ffffff",
    "--color-secondary": card,
    "--color-secondary-foreground": ink,
    "--color-muted": card,
    "--color-muted-foreground": quiet(0.55),
    "--color-accent": pill,
    "--color-accent-foreground": ink,
    "--color-accent-quiet": quiet(0.65),
    "--color-link": accent,
    "--color-destructive": readable(destructive, ink, grounds),
    "--color-ad": readable(ad, ink, grounds),
    "--color-border": blendOver(ink, paper, step.line),
    "--color-input": pill,
    "--color-ring": blendOver(ink, paper, step.ring),
    "--color-grouped": dark ? paper : card,
    "--color-group": dark ? card : paper,
    "--color-sheet": card,
    "--color-sheet-group": dark ? pill : paper,
  }
}
