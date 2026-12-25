// LOFI-FORK: a book's tile, which opens the book and holds its menu (see FORK.md).
import { Link } from "expo-router"
import { type SFSymbol } from "sf-symbols-typescript"

import { SpokenTile } from "./SpokenTile"
import { type BookTileLinkProps } from "./bookTileLink.types"
import { type BookEntry, type Does } from "./books/bookMenu"

function drawn(entry: BookEntry, onSelect: (does: Does) => void) {
  const { id, title, on, destructive, disabled, does, entries } = entry
  const icon = entry.icon ? { icon: entry.icon as SFSymbol } : {}
  if (entries) {
    return (
      <Link.Menu key={id} title={title} {...icon}>
        {entries.map((each) => drawn(each, onSelect))}
      </Link.Menu>
    )
  }
  return (
    <Link.MenuAction
      key={id}
      title={title}
      {...icon}
      isOn={on === true}
      destructive={destructive === true}
      disabled={disabled === true}
      onPress={() => {
        if (does) onSelect(does)
      }}
    />
  )
}

/**
 * On iOS the menu is the link's own, which UIKit shows over the tile itself. A SwiftUI menu
 * around the tile would leave an empty place in the shelf once it closes (see `TapMenu`).
 */
export function BookTileLink({
  href,
  entries,
  onSelect,
  children,
}: BookTileLinkProps) {
  return (
    <SpokenTile tile={children}>
      <Link asChild href={href}>
        <Link.Trigger>{children}</Link.Trigger>
        <Link.Menu>{entries.map((entry) => drawn(entry, onSelect))}</Link.Menu>
      </Link>
    </SpokenTile>
  )
}
