// LOFI-FORK: which part of the bookcase is near the window (see docs/PLAN.md BS2, FORK.md).
import { useCallback, useState } from "react"
import { type LayoutChangeEvent } from "react-native"
import type Animated from "react-native-reanimated"
import {
  type AnimatedRef,
  type SharedValue,
  useAnimatedReaction,
  useSharedValue,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

import { useAfterFirstFrame } from "@/podcasts/useAfterFirstFrame"

import { STEP, type Seen, seenAround, seenFirst } from "./shelfWindow"

/** The page that the bookcase is the last thing on. */
export interface BookcaseScroll {
  ref: AnimatedRef<Animated.ScrollView>
  offset: SharedValue<number>
  /** How high the page's content is, and the window it scrolls in. */
  contentHeight: SharedValue<number>
  viewHeight: SharedValue<number>
}

/** What to draw of the bookcase in a window `height` high. `onLayout` goes to its root. */
export function useSeen(
  { offset, contentHeight }: BookcaseScroll,
  height: number,
): { seen: Seen; onLayout: (event: LayoutChangeEvent) => void } {
  const later = useAfterFirstFrame()
  const [step, setStep] = useState(-1)
  const own = useSharedValue(0)
  useAnimatedReaction(
    () => {
      // The bookcase ends where the page does, so its top needs no measuring. Until both heights
      // are known there is nothing to say.
      const top = contentHeight.get() - own.get()
      return own.get() === 0 || top < 0
        ? null
        : Math.floor((offset.get() - top) / STEP)
    },
    (now, before) => {
      if (now !== null && now !== before) scheduleOnRN(setStep, now)
    },
  )
  const onLayout = useCallback(
    ({ nativeEvent }: LayoutChangeEvent) => own.set(nativeEvent.layout.height),
    [own],
  )
  return {
    seen: later ? seenAround(step, height) : seenFirst(height),
    onLayout,
  }
}
