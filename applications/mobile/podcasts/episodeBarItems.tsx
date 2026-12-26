// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"

import { type MenuItem } from "@/modules/podcasts/episodeMenuModel"

import { type EpisodeMenuState } from "./EpisodeMenu"

/**
 * The bar of an episode's page: Share, and the episode's own menu under "…". It returns the items
 * themselves, not a component, because a toolbar finds its items among its direct children.
 */
export function episodeBarItems({ layout, select }: EpisodeMenuState) {
  const entry = ({ id, title, icon, destructive }: MenuItem) => (
    <Stack.Toolbar.MenuAction
      key={id}
      icon={icon as never}
      {...(destructive ? { destructive: true } : {})}
      onPress={() => select(id)}
    >
      {title}
    </Stack.Toolbar.MenuAction>
  )
  const groups = [layout.top, ...layout.groups]
    // Share has its own button beside the menu.
    .map((group) => group.filter(({ id }) => id !== "share"))
    .filter((group) => group.length > 0)
  return [
    <Stack.Toolbar.Button
      key="share"
      icon="square.and.arrow.up"
      accessibilityLabel="Share"
      onPress={() => select("share")}
    />,
    <Stack.Toolbar.Menu
      key="more"
      icon="ellipsis"
      accessibilityLabel="More for this episode"
    >
      {groups.map((group) => (
        <Stack.Toolbar.Menu key={group[0]?.id} inline>
          {group.map(entry)}
        </Stack.Toolbar.Menu>
      ))}
    </Stack.Toolbar.Menu>,
  ]
}
