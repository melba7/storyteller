// LOFI-FORK: the colours of whatever stands on a page (see apple-look/tone.ts, FORK.md).
import { type ReactNode, createContext, use, useMemo } from "react"
import { useCSSVariable } from "uniwind"

import { type Rgb, type Tone, coverTone } from "./tone"

const Ground = createContext<Tone | null>(null)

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

/** The colours to draw with. Outside a coloured page they are the app's theme's. */
export function useTone(): Tone {
  const cover = use(Ground)
  const [page, ink, quiet, line, pill, card, accent] = useCSSVariable([
    "--color-background",
    "--color-foreground",
    "--color-muted-foreground",
    "--color-border",
    "--color-accent",
    "--color-secondary",
    "--color-primary",
  ]) as string[]
  return useMemo(
    () =>
      cover ?? {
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
      },
    [cover, page, ink, quiet, line, pill, card, accent],
  )
}
