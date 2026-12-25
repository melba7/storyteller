// LOFI-FORK: how highlights and the sentence that is read aloud are drawn (see
// docs/POLISH-DESIGN.md, FORK.md). Pure, so it is tested without a phone.
//
// A highlight is saved as one of five names, and that never changes. Drawn as the pure colours of
// those names and laid over the words, blue words stood on dark blue. Here a name is one of iOS's
// own colours, thin on the paper of the reading theme and behind the words, which keep their ink.
import { type HighlightTint } from "@/colors"
import {
  blendOver,
  contrastBetween,
  luminanceOf,
} from "@/modules/podcasts/artworkTint"

/** The paper and the ink of a reading theme, both as "#rrggbb". */
export interface PageColors {
  background: string
  foreground: string
}

/** What is behind marked words, and the thin line at its lower edge. */
export interface Mark {
  ground: string
  line: string
}

/** Words need this much contrast. */
const WORDS = 4.5
/** How much of a colour is in the ground and in the line. A dark page needs more to be seen. */
const SHARES = {
  light: { ground: 0.38, line: 0.8 },
  dark: { ground: 0.36, line: 0.7 },
}
/** A theme of one's own can have words that are hard to read anywhere: a mark still shows there. */
const LEAST = 0.12

const TINTS: Record<"light" | "dark", Record<HighlightTint, string>> = {
  light: {
    yellow: "#ffcc00",
    red: "#ff3b30",
    green: "#34c759",
    blue: "#007aff",
    magenta: "#af52de",
  },
  dark: {
    yellow: "#ffd60a",
    red: "#ff453a",
    green: "#30d158",
    blue: "#0a84ff",
    magenta: "#bf5af2",
  },
}

/** The colours one can highlight with, in the order of the menu. */
export const HIGHLIGHTS = Object.keys(TINTS.light) as HighlightTint[]

const lookOf = ({ background, foreground }: PageColors) =>
  luminanceOf(background) < luminanceOf(foreground) ? "dark" : "light"

/** A highlight's colour by itself: the dot in the menu, the bar beside its words in a list. */
export function highlightTint(color: HighlightTint, page: PageColors): string {
  return TINTS[lookOf(page)][color]
}

/** `tint` as a mark on this page. There is as much of it as the words on it allow. */
export function markOn(tint: string, page: PageColors): Mark {
  const { background, foreground } = page
  const { ground, line } = SHARES[lookOf(page)]
  let share = ground
  while (
    share > LEAST &&
    contrastBetween(blendOver(tint, background, share), foreground) < WORDS
  )
    share -= 0.02
  return {
    ground: blendOver(tint, background, share),
    line: blendOver(tint, background, line),
  }
}

/**
 * Every mark the reader's page can have, by the name of its colour. `spoken` is the sentence that
 * is read aloud. Its colour is one of the listener's own, or "yellow" until one is chosen. It alone
 * has a line, so that it can be told from a highlight. A line under every row of a long highlight
 * made the page restless.
 */
export function readerMarks(
  spoken: string | undefined,
  page: PageColors,
): Record<HighlightTint | "spoken", Mark> {
  const mark = (color: HighlightTint): Mark => {
    const { ground } = markOn(highlightTint(color, page), page)
    return { ground, line: ground }
  }
  return {
    yellow: mark("yellow"),
    red: mark("red"),
    green: mark("green"),
    blue: mark("blue"),
    magenta: mark("magenta"),
    spoken: markOn(
      /^#[0-9a-f]{6}$/i.test(spoken ?? "")
        ? spoken!
        : highlightTint("yellow", page),
      page,
    ),
  }
}
