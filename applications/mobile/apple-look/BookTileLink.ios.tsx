// LOFI-FORK: a book's tile, which opens the book and holds its menu (see FORK.md).
import { Link } from "expo-router"
import { type SFSymbol } from "sf-symbols-typescript"

import { type MenuAction } from "@/components/ui/menu.types"

import { SpokenTile } from "./SpokenTile"
import { type BookTileLinkProps } from "./bookTileLink.types"

function entry(action: MenuAction) {
  const { title, attributes, subactions } = action
  const id = action.id ?? title
  const icon =
    typeof action.image === "string" ? { icon: action.image as SFSymbol } : {}
  if (subactions && subactions.length > 0) {
    return (
      <Link.Menu key={id} title={title} {...icon}>
        {subactions.map(entry)}
      </Link.Menu>
    )
  }
  return (
    <Link.MenuAction
      key={id}
      title={title}
      {...icon}
      destructive={attributes?.destructive === true}
      disabled={attributes?.disabled === true}
      onPress={() => action.onPress?.()}
    />
  )
}

/**
 * On iOS the menu is the link's own, which UIKit shows over the tile itself. A SwiftUI menu
 * around the tile would leave an empty place in the shelf once it closes (see `TapMenu`).
 * The tile zooms into the cover at the top of the book's page (apple-look/BookPageTop.tsx).
 */
export function BookTileLink({ href, actions, children }: BookTileLinkProps) {
  return (
    <SpokenTile tile={children}>
      <Link asChild href={href}>
        <Link.Trigger withAppleZoom>{children}</Link.Trigger>
        <Link.Menu>{actions.map(entry)}</Link.Menu>
      </Link>
    </SpokenTile>
  )
}
