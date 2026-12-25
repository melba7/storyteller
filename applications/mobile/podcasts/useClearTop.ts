// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { getHinge } from "expo-hinge"
import { useState } from "react"

/**
 * iOS lays a blurred band with a hard edge under a page's bar. On an iPhone Duo the bar's buttons
 * stand in the strip at the side, so nothing is over the page and the band only cuts its top.
 */
const NOTHING = { scrollEdgeEffects: { top: "hidden" } } as const
/** On other phones the page scrolls under the clock, where a soft shade keeps it readable. */
const SHADE = { scrollEdgeEffects: { top: "soft" } } as const

/**
 * The options of a page whose picture or colour begins at the glass's upper edge. They are chosen
 * once: options that change while a page is open stay after it.
 */
export function useClearTop() {
  const [options] = useState(() => (getHinge() === null ? SHADE : NOTHING))
  return options
}
