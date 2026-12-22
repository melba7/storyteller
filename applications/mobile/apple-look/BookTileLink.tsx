// LOFI-FORK: a book's tile, which opens the book and holds its menu (see FORK.md).
import { Link } from "expo-router"

import { Menu } from "@/components/ui/menu"

import { type BookTileLinkProps } from "./bookTileLink.types"

export function BookTileLink({ href, actions, children }: BookTileLinkProps) {
  return (
    <Menu actions={actions} shouldOpenOnLongPress>
      <Link asChild href={href}>
        {children}
      </Link>
    </Menu>
  )
}
