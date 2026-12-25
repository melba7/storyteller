// LOFI-FORK: a book's tile, which opens the book and holds its menu (see FORK.md).
import { type Href } from "expo-router"
import { type ReactElement } from "react"
import { type AccessibilityProps, type PressableProps } from "react-native"

import { type BookEntry, type Does } from "./books/bookMenu"

export type BookTileLinkProps = {
  /** The page a tap opens. */
  href: Href
  /** The menu a long press opens. */
  entries: BookEntry[]
  onSelect: (does: Does) => void
  /** The tile, one element that takes `onPress` and says what it is. */
  children: ReactElement<AccessibilityProps & Pick<PressableProps, "onPress">>
}
