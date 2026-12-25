// LOFI-FORK: the colour that stands under iOS's own bars (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode, useEffect, useSyncExternalStore } from "react"
import { ScopedTheme, useUniwind } from "uniwind"

import { ToneProvider } from "./Tone"
import { type Rgb } from "./tone"

let under: Rgb | null = null
const listeners = new Set<() => void>()

function put(color: Rgb | null) {
  under = color
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Said by a page that is all in a cover's dark colour, while it is in front (null otherwise). In a
 * light theme iOS would draw pale glass with black symbols and a dark purple tab over it.
 */
export function useColorUnderBars(page: Rgb | null) {
  const [red, green, blue] = page ?? []
  useEffect(() => {
    if (red === undefined || green === undefined || blue === undefined) return
    const mine: Rgb = [red, green, blue]
    put(mine)
    return () => {
      // The page that came in front may have said its own already.
      if (under === mine) put(null)
    }
  }, [red, green, blue])
}

/** That colour, for the tabs. A dark theme's bars are dark anyway: it is null, and nothing draws. */
export function useUnderBars(dark: boolean): Rgb | null {
  return useSyncExternalStore(subscribe, () => (dark ? null : under))
}

/** What stands on the glass of the tabs (the mini player), in the colours of what is under it. */
export function OnTheBars({
  color,
  children,
}: {
  color: Rgb | null
  children: ReactNode
}) {
  const { theme } = useUniwind()
  // Colours read as a value stay those of the theme in which a part was drawn first (see
  // ThemeScope), so the mini player that came over a coloured page is drawn anew after it.
  return (
    <ScopedTheme key={color ? "color" : "theme"} theme={color ? "dark" : theme}>
      <ToneProvider cover={color}>{children}</ToneProvider>
    </ScopedTheme>
  )
}
