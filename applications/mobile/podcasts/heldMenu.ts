// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { ActionSheetIOS, Platform } from "react-native"

import { type MenuLayout } from "@/modules/podcasts/episodeMenuModel"

import { pick } from "./haptics"

/**
 * The menu of something held, for an app that is older than its JavaScript and cannot open iOS's
 * own menu there (`HOLDS`): the same entries in a sheet from below.
 */
export function openHeldMenu(
  title: string,
  layout: MenuLayout,
  onSelect: (id: string) => void,
) {
  if (Platform.OS !== "ios") return
  const entries = [...layout.top, ...layout.groups.flat()]
  pick()
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...entries.map((entry) => entry.title), "Cancel"],
      cancelButtonIndex: entries.length,
      destructiveButtonIndex: entries.flatMap((entry, index) =>
        entry.destructive ? [index] : [],
      ),
    },
    (index) => {
      const entry = entries[index]
      if (entry) onSelect(entry.id)
    },
  )
}
