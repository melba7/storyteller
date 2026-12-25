// LOFI-FORK: the chapter that plays is in sight when the list opens (see FORK.md).
import { useRef } from "react"
import { type LayoutChangeEvent, type ScrollViewInstance } from "react-native"

import { type RowPlace, listStart } from "./listStart"

/**
 * Scrolls a list once, as it opens, to the row that plays (listStart.ts). Give `list` and `onList`
 * to the ScrollView and `onRow(index)` to its rows. `foot` is what stays free under the last row.
 */
export function usePlayingInSight(playing: number | null, foot: number) {
  const list = useRef<ScrollViewInstance>(null)
  const rows = useRef(new Map<number, RowPlace>())
  const room = useRef<number | null>(null)
  const placed = useRef(false)

  const place = () => {
    if (placed.current || playing === null || room.current === null) return
    const y = listStart(rows.current, playing, room.current - foot)
    if (y === null) return
    placed.current = true
    if (y > 0) list.current?.scrollTo({ y, animated: false })
  }
  return {
    list,
    onList: ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      room.current = layout.height
      place()
    },
    /** Only two rows are measured: the one that plays and the one before it. */
    onRow: (index: number) =>
      playing !== null && (index === playing || index === playing - 1)
        ? ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
            rows.current.set(index, layout)
            place()
          }
        : undefined,
  }
}
