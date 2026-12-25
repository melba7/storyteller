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

  useLayoutEffect(() => {
    const list = ref.current
    // A frame later, when iOS knows how long the list is now: it scrolls no further than that.
    let frame: number | null = requestAnimationFrame(() => {
      frame = null
      if (kept.current === 0) return
      void list?.scrollToIndex({
        index: kept.current,
        viewPosition: 0.5,
        animated: false,
      })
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
      const { scroll } = list.getState()
      const offset = scrollWithHeader(scroll, before, headerSize)
      if (offset !== null) void list.scrollToOffset({ offset, animated: false })
    },
  }
}
