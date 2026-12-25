// LOFI-FORK: a list stands at the same place on the next page (see docs/POLISH-DESIGN.md, FORK.md).
import { useNavigation } from "expo-router"
import { useEffect, useMemo, useRef, useState } from "react"
import { type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"

import {
  type PlacedList,
  addList,
  bringAlong,
  keepPlace,
  placeOf,
  rowsUntil,
} from "./listPlace"

/** What a `FlatList` and a `ScrollView` can both be asked for. */
interface Scrolls {
  scrollToOffset?: (to: { offset: number; animated: boolean }) => void
  scrollTo?: (to: { y: number; animated: boolean }) => void
}

type Scrolled = NativeSyntheticEvent<NativeScrollEvent>

/** A pixel, far too little to see. */
const NUDGE = 1 / 3

/**
 * The props for a list that two pages show, like the episodes in the right half of the open phone:
 * `<FlatList {...useListPlace("latest", episodes.length)} />`, or a `ScrollView`. The list on the next
 * page stands where the first one does from its first frame on, and when Mo goes back, the first one
 * stands where the other was left. `key` names what the list shows; for another one give the list
 * itself a new `key` too. Both lists need the same rows at the same width, and the rows have to be
 * there when the list is drawn first. `count` is the number of rows (a `ScrollView` needs none).
 */
export function useListPlace(key: string, count = 0) {
  const navigation = useNavigation()
  const ref = useRef<Scrolls | null>(null)
  const [start] = useState(() => {
    const place = placeOf(key)
    return place && { ...place, rows: rowsUntil(place, count) }
  })

  const [list, handlers] = useMemo(() => {
    const list: PlacedList = {
      goTo: (y) => {
        if (ref.current?.scrollToOffset) {
          ref.current.scrollToOffset({ offset: y, animated: false })
        } else {
          ref.current?.scrollTo?.({ y, animated: false })
        }
      },
    }
    const note = ({ nativeEvent }: Scrolled) => {
      // A list under the page in front only follows.
      if (!navigation.isFocused()) return false
      const { contentOffset, contentSize, layoutMeasurement } = nativeEvent
      const seen = contentOffset.y + layoutMeasurement.height
      const share = contentSize.height > 0 ? seen / contentSize.height : 1
      keepPlace(key, { y: contentOffset.y, share: Math.min(1, share) })
      return true
    }
    const rest = (event: Scrolled) => {
      if (note(event)) bringAlong(key, list)
    }
    return [
      list,
      {
        onScroll: (event: Scrolled) => void note(event),
        onScrollEndDrag: rest,
        onMomentumScrollEnd: rest,
        onScrollToTop: rest,
      },
    ] as const
  }, [key, navigation])

  useEffect(() => {
    // A FlatList learns only from a scroll where it stands, and then draws the rows around.
    if (start) list.goTo(start.y + NUDGE)
    return addList(key, list)
  }, [key, list, start])

  return {
    ref: ref as never,
    ...handlers,
    scrollEventThrottle: 16,
    // The top lies above 0 when iOS keeps room for a bar.
    scrollToOverflowEnabled: true,
    ...(start && {
      contentOffset: { x: 0, y: start.y },
      initialNumToRender: start.rows,
    }),
  }
}
