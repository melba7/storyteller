// LOFI-FORK: a book's tile, which opens the book and holds its menu (see FORK.md).
import { useRouter } from "expo-router"
import { cloneElement } from "react"

import { OwnSwipeView } from "@/modules/podcasts/ownSwipeView"
import { pushOnce } from "@/modules/podcasts/routes"

import { type BookTileLinkProps } from "./bookTileLink.types"
import { entryOf, heldEntries } from "./books/bookMenu"

/**
 * On iOS one native view stands around the tile and makes its menu when it is held, as around a
 * show's tile (`HoldMenu`). The router's own `Link.Menu` makes a native view of every entry, ten
 * and more for each cover, and a page of covers came late for menus that hardly ever open.
 */
export function BookTileLink({
  href,
  entries,
  onSelect,
  children,
}: BookTileLinkProps) {
  const router = useRouter()
  const open = () => pushOnce(router, href)
  return (
    <OwnSwipeView
      swipes={false}
      hold={heldEntries(entries)}
      // The tile is lifted as it is, without a ground of its own.
      holdMargin={0}
      holdCorner={0}
      onHold={({ nativeEvent: { id } }) => {
        const does = entryOf(entries, id)?.does
        if (id === "open") open()
        else if (does) onSelect(does)
      }}
    >
      {cloneElement(children, { onPress: open })}
    </OwnSwipeView>
  )
}
