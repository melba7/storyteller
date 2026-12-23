// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useLayoutEffect, useRef } from "react"
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from "react-native"

import { restingAt } from "@/modules/podcasts/homeLook"

/** A FlatList or a ScrollView. */
type Row = {
  getScrollResponder: () =>
    | Pick<ScrollViewInstance, "scrollTo">
    | null
    | undefined
}

/**
 * What a sideways row needs to rest card by card; `step` is a card's width with its gap. When an
 * iPhone Duo opens or closes, or a phone turns, the cards get another width. iOS keeps the points
 * the row was moved by, which then end in the middle of a card, so this moves it to the same card.
 */
export function useRestingCard<T extends Row>(step: number) {
  const ref = useRef<T>(null)
  const rest = useRef({ x: 0, step })
  useLayoutEffect(() => {
    const { x: before, step: old } = rest.current
    const x = restingAt(before, old, step)
    rest.current = { x, step }
    if (x !== before) {
      ref.current?.getScrollResponder()?.scrollTo({ x, animated: false })
    }
  }, [step])

  function onRest({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    rest.current.x = nativeEvent.contentOffset.x
  }

  return {
    ref,
    snapToInterval: step,
    onScrollEndDrag: onRest,
    onMomentumScrollEnd: onRest,
  }
}
