import { useEffect, useState } from "react"
import { useWindowDimensions } from "react-native"

// LOFI-FORK: the hinge speaks first, the window has the last word (see FORK.md)
import { restingWord, spansFold, watchHinge } from "@/apple-look/fold"

/**
 * Whether the device is open far enough for its window to span the fold.
 */
export function useSpansFold() {
  const windowSize = useWindowDimensions()
  const [word, setWord] = useState(restingWord)

  useEffect(() => watchHinge(setWord), [])

  return spansFold(windowSize, word)
}
