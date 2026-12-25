// LOFI-FORK: a book's tile, which opens the book and holds its menu (see FORK.md).
import { Link } from "expo-router"

import { Menu, type MenuAction } from "@/components/ui/menu"

import { type BookTileLinkProps } from "./bookTileLink.types"
import { type BookEntry, type Does } from "./books/bookMenu"

function action(entry: BookEntry, onSelect: (does: Does) => void): MenuAction {
  const { id, title, on, destructive, disabled, does, entries } = entry
  return {
    id,
    title,
    ...(on ? { state: "on" as const } : {}),
    attributes: {
      destructive: destructive === true,
      disabled: disabled === true,
    },
    ...(does ? { onPress: () => onSelect(does) } : {}),
    ...(entries
      ? { subactions: entries.map((each) => action(each, onSelect)) }
      : {}),
  }
}

export function BookTileLink({
  href,
  entries,
  onSelect,
  children,
}: BookTileLinkProps) {
  return (
    <Menu
      actions={entries.map((entry) => action(entry, onSelect))}
      shouldOpenOnLongPress
    >
      <Link asChild href={href}>
        {children}
      </Link>
    </Menu>
  )
}
