// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Link } from "expo-router"
import { type SFSymbol } from "sf-symbols-typescript"

import {
  type MenuItem,
  type MenuLayout,
} from "@/modules/podcasts/episodeMenuModel"

/**
 * An episode's one menu as what a `Link.Menu` holds: Save and Share across the top, then its
 * groups with a line between them. A function and not a component: the router's menu takes only
 * its own parts.
 */
export function holdMenu(layout: MenuLayout, onSelect: (id: string) => void) {
  const action = ({ id, title, icon, destructive = false }: MenuItem) => (
    <Link.MenuAction
      key={id}
      title={title}
      icon={icon as SFSymbol}
      destructive={destructive}
      onPress={() => onSelect(id)}
    />
  )
  return [
    <Link.Menu key="top" inline elementSize="medium">
      {layout.top.map(action)}
    </Link.Menu>,
    ...layout.groups.map((group) => (
      <Link.Menu key={group[0]?.id} inline>
        {group.map(action)}
      </Link.Menu>
    )),
  ]
}
