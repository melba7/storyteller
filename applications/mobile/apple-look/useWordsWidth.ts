// LOFI-FORK: the Apple Podcasts look for the Books side (see FORK.md).
import { useState } from "react"
import { type LayoutChangeEvent, type TextLayoutEvent } from "react-native"

import { useWindowFrame } from "./WindowFrame"
import { useFontScale } from "./useFontScale"
import { type WordsRoom, nextRoom } from "./wordsRoom"

/**
 * Keeps what follows a heading beside its words. A text that wraps takes the whole row, so the
 * chevron behind it stood alone at the far edge. This gives the text the width of its longest line.
 *
 * Give the text the `key`: it is a new text in a new room. The report about the narrow lines of a
 * closed phone can come after the phone has been opened, and the heading kept two lines there.
 * Give the row around the text and its chevron `onRoom`: while a phone is being opened that row can
 * be very narrow for a moment, and what was measured there does not hold for the wide one.
 */
export function useWordsWidth(words: string) {
  const fontScale = useFontScale()
  const { width } = useWindowFrame()
  const [room, setRoom] = useState<WordsRoom>({ width: 0, times: 0 })
  const key = `${words} ${width} ${fontScale} ${room.times}`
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
    onRoom: (event: LayoutChangeEvent) => {
      const row = event.nativeEvent.layout.width
      setRoom((was) => nextRoom(was, row))
    },
  }
}
