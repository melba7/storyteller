// LOFI-FORK: a book's cover beside its words in a low window (see docs/POLISH-DESIGN.md, FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { type Room } from "@/apple-look/foldRules"
import { SPACE } from "@/apple-look/look"
import { fillsScreen } from "@/apple-look/sheetFrame"
import { useWhenSeen } from "@/apple-look/useWhenSeen"
import { useEpisodeTop } from "@/podcasts/EpisodePane"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { lowCover } from "./bookPage"
import { type CoverKind } from "./bookSizes"

/** Between the bar's row and the cover, where the bar's buttons are not at the side. */
const UNDER_BAR = 10
/** The mini player at the bottom, and the same with the tabs under it where they are not at the side. */
const UNDER = { strip: 72, tabs: 119 } as const
/** Between the cover and the words. */
const GAP = 24
/** What a line of the title has over its capitals. */
const TITLE_AIR = 6

/**
 * On a phone on its side the cover alone would fill the page, with the title under the bars. It
 * stands at the left there and the words with the buttons beside it, as on the open phone. Null in
 * every other window. `top` and `title` are counted from where the page begins under its bar, and
 * `words` is the room that the words are laid out in.
 */
export function useLowCover(kind: CoverKind): {
  cover: number
  left: number
  top: number
  title: number
  words: Room
} | null {
  const window = useWindowFrame()
  const { left } = usePageFrame()
  const { marginTop, barHeight } = useEpisodeTop()
  const strip = useWhenSeen(useVerticalBarEdgeIOS()) !== null
  if (!fillsScreen(window)) return null
  const top = strip ? marginTop : UNDER_BAR
  const under = strip ? UNDER.strip : UNDER.tabs
  const free = window.height - barHeight - top - under - SPACE.insideCard
  const cover = lowCover(free, kind)
  return {
    cover,
    left,
    top,
    title: top - TITLE_AIR,
    words: { ...window, left: window.left + cover + GAP },
  }
}
