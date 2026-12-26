// LOFI-FORK: a list beside what it belongs to or what it opened (see docs/POLISH-DESIGN.md,
// FORK.md).
import { type ReactNode, useMemo } from "react"
import { View } from "react-native"

import { PaneFrame, useWindowFrame } from "./WindowFrame"
import { halvesOf, standingFold } from "./foldRules"

/** Where the fold stands, or null when the window has one column. */
export function useStandingFold(): number | null {
  const { half, width, height } = useWindowFrame()
  return half === "left" ? width : standingFold({ width, height })
}

/** Which half of the open phone this part stands in, or null when it has the whole page. */
export function useHalf(): "left" | "right" | null {
  return useWindowFrame().half ?? null
}

/**
 * On the open iPhone Duo: `children` (the page's list) in the right half and `left` in the left
 * half, meeting at the fold. In every other window, and as long as `left` is null, only `children`,
 * over the whole page.
 *
 * Put it at the top of the page, before the bar. The list stays the page's first view and stays
 * mounted, so iOS's bars go on working and the list keeps its place when the phone is folded: it is
 * always as wide as the window, and only what it pads its content with changes. So the list and its
 * rows must take their sides from `usePageFrame()`, never from `-safe` classes, which go by the
 * window. The same holds for what stands in `left`, which brings its own scroll view.
 */
export function Halves({
  left,
  children,
}: {
  left: ReactNode
  children: ReactNode
}) {
  const window = useWindowFrame()
  const fold = left === null || window.half ? null : standingFold(window)
  const rooms = useMemo(
    () => (fold === null ? null : halvesOf(window, fold)),
    [fold, window],
  )
  return (
    <>
      <PaneFrame room={rooms?.right ?? window}>{children}</PaneFrame>
      {rooms ? (
        <View
          className="absolute top-0 bottom-0 left-0 overflow-hidden"
          style={{ width: rooms.left.width }}
        >
          <PaneFrame room={rooms.left}>{left}</PaneFrame>
        </View>
      ) : null}
    </>
  )
}
