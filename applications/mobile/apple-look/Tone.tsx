// LOFI-FORK: the colours of whatever stands on a page (see apple-look/tone.ts, FORK.md).
import { type ReactNode, createContext, use, useMemo } from "react"
import { useCSSVariable } from "uniwind"

import { type Rgb, type Tone, coverTone, sheetPill } from "./tone"

/** A page in a cover's colour, a sheet, or the app's own page. */
const Ground = createContext<Tone | "sheet" | null>(null)

/**
 * Says what the things inside stand on: a page in a cover's colour, or, with null, the app's own
 * page again (the list under a show's coloured head in light mode).
 */
export function ToneProvider({
  cover,
  children,
}: {
  cover: Rgb | null
  children: ReactNode
}) {
  const [red, green, blue] = cover ?? []
  const tone = useMemo(
    () =>
      red === undefined || green === undefined || blue === undefined
        ? null
        : coverTone([red, green, blue]),
    [red, green, blue],
  )
  return <Ground value={tone}>{children}</Ground>
}

/** Says that the things inside stand on a sheet, which is a step lighter than a page. */
export function SheetTone({ children }: { children: ReactNode }) {
  return <Ground value="sheet">{children}</Ground>
}

/** The colours to draw with. Outside a coloured page they are the app's theme's. */
export function useTone(): Tone {
  const ground = use(Ground)
  const [page, ink, quiet, line, pill, card, accent, sheet, group] =
    useCSSVariable([
      "--color-background",
      "--color-foreground",
      "--color-muted-foreground",
      "--color-border",
      "--color-accent",
      "--color-secondary",
      "--color-primary",
      "--color-sheet",
      "--color-sheet-group",
    ]) as string[]
  return useMemo((): Tone => {
    if (ground !== null && ground !== "sheet") return ground
    const theme: Tone = {
      kind: "theme",
      page: page ?? "#000000",
      ink: ink ?? "#ffffff",
      quiet: quiet ?? "#8e8e93",
      facts: quiet ?? "#8e8e93",
      line: line ?? "#2b2b2b",
      pill: pill ?? "#2c2c2e",
      pillInk: accent ?? "#b57bff",
      card: card ?? "#1c1c1e",
      accent: accent ?? "#b57bff",
    }
    if (ground === null || !sheet || !group) return theme
    return {
      ...theme,
      page: sheet,
      card: group,
      pill: sheetPill(sheet, group),
      // Purple words can't be read well enough on this pill. A symbol can.
      pillInk: theme.ink,
    }
  }, [ground, page, ink, quiet, line, pill, card, accent, sheet, group])
}
