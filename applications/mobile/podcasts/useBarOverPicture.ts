// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useHeaderHeight } from "expo-router/react-navigation"
import { useCallback, useRef, useState } from "react"
import { type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { restingBar } from "@/modules/podcasts/pageFrame"

/**
 * For a list whose first row is a picture under the bar: the bar's height to lay that row out
 * with, and whether the picture has scrolled under the bar, which then shows the title.
 */
export function useBarOverPicture() {
  const height = useHeaderHeight()
  const { width } = useWindowFrame()
  const [away, setAway] = useState(false)
  const [kept, setKept] = useState({ height, width })
  const bar = restingBar(kept, { height, width }, away)
  if (bar !== kept) setKept(bar)

  const titleBottom = useRef<number | null>(null)
  const [titleInBar, setTitleInBar] = useState(false)
  const onTitleBottom = useCallback((bottom: number) => {
    titleBottom.current = bottom
  }, [])

  // The list starts under the bar (its automatic inset is the bar's height), so at its top its
  // offset is minus that height, and the page's top edge below the bar is at the offset plus it.
  function onScroll({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    const { y } = nativeEvent.contentOffset
    setAway(y + height > 1)
    if (titleBottom.current === null) return
    setTitleInBar(y + bar.height >= titleBottom.current)
  }

  return { barHeight: bar.height, titleInBar, onTitleBottom, onScroll }
}
