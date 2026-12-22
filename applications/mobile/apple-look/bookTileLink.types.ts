// LOFI-FORK: a book's tile, which opens the book and holds its menu (see FORK.md).
import { type ReactElement } from "react"

import { type MenuAction } from "@/components/ui/menu.types"

export type BookTileLinkProps = {
  /** The page a tap opens. */
  href: `/book/${string}`
  /** The menu a long press opens. */
  actions: MenuAction[]
  /** The tile, one element that takes `onPress`. */
  children: ReactElement
}
