// LOFI-FORK: the short line over the tabs that says what was just done (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { View } from "react-native"

import { isUpNext, pushOnce, upNextHref } from "@/modules/podcasts/routes"

import { ToastHost } from "./Toast"
import { useWindowFrame } from "./WindowFrame"
import { useOverTabs } from "./overTabs"
import { showSection } from "./section"

/** How far the line stands above the mini player. */
const GAP = 12

/**
 * In the middle of the page beside an iPhone Duo's strip. A line about Up Next opens it in the tab
 * one is in.
 */
export function TabsToast() {
  const { left, right } = useWindowFrame()
  const over = useOverTabs()
  const router = useRouter()
  const segments = useSegments()
  function openUpNext() {
    // It is a page of Podcasts, also when the tabs show Books by now.
    showSection("podcasts")
    pushOnce(router, upNextHref(segments))
  }
  return (
    <View
      pointerEvents="box-none"
      className="absolute top-0 bottom-0"
      style={{ left, right }}
    >
      <ToastHost
        bottom={over + GAP}
        onUpNext={isUpNext(segments) ? undefined : openUpNext}
      />
    </View>
  )
}
