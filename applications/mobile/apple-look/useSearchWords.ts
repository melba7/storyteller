// LOFI-FORK: what is typed in a search field, and the lists that answer it (see FORK.md).
import { useEffect, useRef, useState } from "react"
import { type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"

import { useTabHalf } from "./TabHalf"
import { type Section } from "./section"

type Drag = NativeSyntheticEvent<NativeScrollEvent>

/**
 * For a list that is given other rows. iOS leaves it where a finger scrolled it, in the middle of
 * them. `fromTop` has a list that was scrolled made anew: `round` is its key, and `drags` tell of the
 * finger.
 */
export function useFromTop() {
  const [round, setRound] = useState(0)
  const top = useRef<number | null>(null)
  const scrolled = useRef(false)
  function fromTop() {
    if (!scrolled.current) return
    scrolled.current = false
    top.current = null
    setRound((old) => old + 1)
  }
  const drags = {
    onScrollBeginDrag: ({ nativeEvent }: Drag) => {
      // The lowest place counts: folded or turned, the list rests under another bar.
      top.current = Math.min(
        top.current ?? nativeEvent.contentOffset.y,
        nativeEvent.contentOffset.y,
      )
    },
    onScrollEndDrag: ({ nativeEvent }: Drag) => {
      scrolled.current = nativeEvent.contentOffset.y > (top.current ?? 0)
    },
  }
  return { round, fromTop, drags }
}

/**
 * The words in the field of one half's Search. `search` takes what the field says, and "" when the
 * search ends. The `lists` start at their top for other words, and when it ends: the page's title and
 * its field lay over the tiles, and the switch was out of sight.
 *
 * iOS empties the field when the tab shows its other half, and tells nobody. The words go with it.
 */
export function useSearchWords(
  half: Section,
  lists: readonly { fromTop: () => void }[],
) {
  const [term, setTerm] = useState("")
  function search(words: string) {
    if (words.trim() === "" || words.trim() !== term.trim()) {
      for (const list of lists) list.fromTop()
    }
    setTerm(words)
  }
  const away = useTabHalf() !== half
  useEffect(() => {
    if (away) search("")
    // Once: nobody types in the field while the other half is shown.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [away])
  return { term, search }
}
