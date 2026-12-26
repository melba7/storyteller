// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useHeaderHeight } from "expo-router/react-navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { restingBar } from "@/modules/podcasts/pageFrame"

/**
 * For a list whose first row is a picture under the bar: the bar's height to lay that row out
 * with, whether the list was scrolled at all (`away`), and whether that row has scrolled away under
 * the bar (`headGone`). In light mode the clock is white over the picture and dark over the list.
 */
export function useBarOverPicture() {
  const height = useHeaderHeight()
  const { width } = useWindowFrame()
  const [away, setAway] = useState(false)
  const [kept, setKept] = useState({ height, width })
  const bar = restingBar(kept, { height, width }, away)
  if (bar !== kept) setKept(bar)

  const headBottom = useRef<number | null>(null)
  const [headGone, setHeadGone] = useState(false)
  const onHeadBottom = useCallback((bottom: number) => {
    headBottom.current = bottom
  }, [])

  // The list starts under the bar (its automatic inset is the bar's height), so at its top its
  // offset is minus that height, and the page's top edge below the bar is at the offset plus it.
  const look = useCallback(
    (y: number) => {
      setAway(y + height > 1)
      if (headBottom.current !== null) {
        setHeadGone(y + bar.height >= headBottom.current)
      }
    },
    [height, bar.height],
  )
  const offset = useRef<number | null>(null)
  function onScroll({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    offset.current = nativeEvent.contentOffset.y
    look(offset.current)
  }
  // After a turn or a fold the list goes to its new top, often before the bar's new height is known.
  // Nothing scrolls after that, so the page would take itself for one that was scrolled.
  useEffect(() => {
    if (offset.current !== null) look(offset.current)
  }, [look])

  return { barHeight: bar.height, away, headGone, onHeadBottom, onScroll }
}
