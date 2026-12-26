// LOFI-FORK: what stands above the tab bar and the mini player (see docs/POLISH-DESIGN.md, FORK.md).
import { useSegments } from "expo-router"
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { useSafeAreaInsets } from "react-native-safe-area-context"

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
  // The page in front, asked the way React hears of a change: what `tabsAreInFront()` of lastTab.ts
  // said at the start was kept until the next fold, and the message lay on the mini player.
  const inTabs = useSegments().includes("podcasts")
  return HAS_TABS && inTabs ? Math.max(0, over - bottom) : 0
}
