// LOFI-FORK: the Apple Podcasts look for the Books side (see FORK.md).
import { useState } from "react"
import { type TextLayoutEvent, useWindowDimensions } from "react-native"

import { useWindowFrame } from "./WindowFrame"

/**
 * Keeps what follows a heading beside its words. A text that wraps takes the whole row, so the
 * chevron behind it stood alone at the far edge. This gives the text the width of its longest line.
 *
 * Give the text the `key`: it is a new text in a new room. The report about the narrow lines of a
 * closed phone can come after the phone has been opened, and the heading kept two lines there.
 */
export function useWordsWidth(words: string) {
  const { fontScale } = useWindowDimensions()
  const { width } = useWindowFrame()
  const key = `${words} ${width} ${fontScale}`
  const [longest, setLongest] = useState({ key: "", line: 0 })
  const known = longest.key === key
  return {
    key,
    style: known ? { maxWidth: longest.line } : undefined,
    // Once for the same words and window: the narrower text is laid out again and reports again.
    onTextLayout: (event: TextLayoutEvent) => {
      const { lines } = event.nativeEvent
      if (known || lines.length < 2) return
      const line = Math.ceil(Math.max(...lines.map((one) => one.width))) + 1
      setLongest({ key, line })
    },
  }
}
