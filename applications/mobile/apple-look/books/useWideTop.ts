// LOFI-FORK: a book's cover beside its words on a wide page (see docs/POLISH-DESIGN.md, FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { type Room } from "@/apple-look/foldRules"
import { useWhenSeen } from "@/apple-look/useWhenSeen"
import { useEpisodeTop } from "@/podcasts/EpisodePane"

import { type CoverKind, coverHeight } from "./bookSizes"
import { COLUMN, type WideTop, wideTop } from "./pageLayout"

/** Between the bar's row and the cover, where the bar's buttons are not at the side. */
const UNDER_BAR = 10
/** The mini player at the bottom, and the same with the tabs under it where they are not at the side. */
const UNDER = { strip: 72, tabs: 139 } as const

export interface WidePlace extends WideTop {
  /** Where the cover starts, counted from where the page begins under its bar. */
  top: number
  /** Where it ends, counted from the glass's upper edge. */
  end: number
  /** The room that the words beside it are laid out in. */
  room: Room
}

/**
 * How the cover stands beside the words where the page is wide enough (`wideTop`): the open phone
 * held upright, and any phone on its side. Null in every other window.
 */
export function useWideTop(kind: CoverKind): WidePlace | null {
  const window = useWindowFrame()
  const { marginTop, barHeight } = useEpisodeTop()
  const strip = useWhenSeen(useVerticalBarEdgeIOS()) !== null
  const top = strip ? marginTop : UNDER_BAR
  const wide = wideTop(
    window,
    { top: barHeight + top, under: strip ? UNDER.strip : UNDER.tabs },
    kind,
  )
  return (
    wide && {
      ...wide,
      top,
      end: barHeight + top + coverHeight(wide.cover, kind),
      room: { ...window, left: window.left + wide.column + COLUMN.gap },
    }
  )
}
