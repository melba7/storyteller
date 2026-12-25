// LOFI-FORK: what stands above the tab bar and the mini player (see docs/POLISH-DESIGN.md, FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { tabsAreInFront } from "@/modules/podcasts/lastTab"
import { HAS_TABS } from "@/modules/podcasts/routes"

import { useHasMini } from "./mini/playedLast"
import { overTabs } from "./overTabsRules"

/** From the window's lower edge to the top of the mini player, or of the tab bar without one. */
export function useOverTabs(): number {
  const strip = useVerticalBarEdgeIOS()
  return overTabs({ strip: strip !== null, mini: useHasMini() })
}

/**
 * What a message at the lower edge of any page has to keep free besides the safe area, so that it
 * does not lie on the tabs. Nothing above the tabs, as in the reader.
 */
export function useAboveTabs(): number {
  const over = useOverTabs()
  const { bottom } = useSafeAreaInsets()
  return HAS_TABS && tabsAreInFront() ? Math.max(0, over - bottom) : 0
}
