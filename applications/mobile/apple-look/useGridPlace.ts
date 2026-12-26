// LOFI-FORK: the place in a grid of books when its columns change (see FORK.md).
import {
  type LegendListMetrics,
  type LegendListRef,
} from "@legendapp/list/react-native"
import { useLayoutEffect, useRef } from "react"
import { useWindowDimensions } from "react-native"

import { bookToKeep, scrollWithHeader } from "./gridPlace"

/**
 * Keeps the place in a LegendList when its columns change: an iPhone Duo opens or closes, or a
 * phone turns. The list forgets the height of every row then, and with it its place. What stands
 * in the middle of the window stays there, not what stands at its top: iOS opens the large title
 * over the page when a phone folds. What stands over the grid can change its height then too, also
 * while the columns stay, and on iOS the list does not make up for that. Spread what this returns on
 * the list.
 */
export function useGridPlace(columns: number) {
  const { height } = useWindowDimensions()
  const ref = useRef<LegendListRef>(null)
  const header = useRef(0)
  const kept = useRef(0)
  // The list's way to the kept book, until it is there.
  const way = useRef<Promise<void> | null>(null)

  function goToKept() {
    const list = ref.current
    if (!list || kept.current === 0) return
    const going = list.scrollToIndex({
      index: kept.current,
      viewPosition: 0.5,
      animated: false,
    })
    way.current = going
    void going.then(() => {
      if (way.current === going) way.current = null
    })
  }

  useLayoutEffect(() => {
    const list = ref.current
    // A frame later, when iOS knows how long the list is now: it scrolls no further than that.
    let frame: number | null = requestAnimationFrame(() => {
      frame = null
      goToKept()
    })
    // React runs this before the list goes over to its new columns.
    return () => {
      if (frame !== null) {
        cancelAnimationFrame(frame)
        return
      }
      if (!list) return
      const { data, scroll, positionAtIndex } = list.getState()
      kept.current = bookToKeep(kept.current, {
        columns,
        count: data.length,
        height,
        scroll,
        header: header.current,
        positionAt: positionAtIndex,
      })
    }
  }, [columns, height])

  return {
    ref,
    onMetricsChange: ({ headerSize }: LegendListMetrics) => {
      const list = ref.current
      const before = header.current
      header.current = headerSize
      if (!list) return
      if (way.current) {
        // The list waits with a move until its new columns have settled, and another move takes
        // the place of the one it waits with. So it is told the same again.
        if (headerSize !== before) goToKept()
        return
      }
      const { scroll } = list.getState()
      const offset = scrollWithHeader(scroll, before, headerSize)
      if (offset !== null) void list.scrollToOffset({ offset, animated: false })
    },
  }
}
