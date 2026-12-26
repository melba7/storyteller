// LOFI-FORK: a list stands at the same place beside its episode (see docs/POLISH-DESIGN.md, FORK.md).
import { type RefObject, useCallback, useEffect, useRef } from "react"
import { type FlatList } from "react-native"

import { useStandingFold } from "@/apple-look/Halves"
import { useListPlace } from "@/apple-look/useListPlace"
import { type ListSource } from "@/modules/podcasts/listSource"

/** A row up to this one is seen while the list stands at its top. */
const SEEN_AT_TOP = 3
/** How far down in the window a row stands that is brought into view: 0 is its top. */
const VIEW_POSITION = 0.3
const MOST_TRIES = 4

/** What `useStandingList` is for a `DragList`, which draws all its rows at once. Its `scroll`. */
export function useDragPlace(source: ListSource) {
  return useListPlace(useStandingFold() !== null ? source : `page:${source}`)
}

/**
 * The props for a list of episodes that stands on its own page and, on the open phone, beside the
 * episode that was opened from it: the second one stands where the first was left. When the phone is
 * opened on an episode's page its list is new, so the row of the episode, number `chosen`, is
 * brought into view then, if the list's top does not show it. Spread it on a `FlatList` after the
 * list's own `initialNumToRender`.
 */
export function useStandingList(
  source: ListSource,
  count: number,
  chosen = -1,
) {
  // The rows of a page of one column have other heights than those of a half.
  const half = useStandingFold() !== null
  const place = useListPlace(half ? source : `page:${source}`, count)
  const ref = place.ref as RefObject<FlatList | null>
  const bring = useCallback(
    (index: number) => {
      ref.current?.scrollToIndex({
        index,
        viewPosition: VIEW_POSITION,
        animated: false,
      })
    },
    [ref],
  )
  const looked = useRef(place.contentOffset !== undefined)
  useEffect(() => {
    if (looked.current || count === 0) return
    looked.current = true
    if (chosen > SEEN_AT_TOP) bring(chosen)
  }, [bring, chosen, count])
  // A row that was not drawn yet has no place. The list goes about there, draws the rows around
  // it, and then finds it.
  const tries = useRef(0)
  const onScrollToIndexFailed = useCallback(
    (failed: { index: number; averageItemLength: number }) => {
      ref.current?.scrollToOffset({
        offset: failed.index * failed.averageItemLength,
        animated: false,
      })
      tries.current += 1
      if (tries.current <= MOST_TRIES) setTimeout(() => bring(failed.index), 60)
    },
    [bring, ref],
  )
  return { ...place, onScrollToIndexFailed }
}
