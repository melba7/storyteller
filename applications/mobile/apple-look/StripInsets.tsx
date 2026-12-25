// LOFI-FORK: the strip of an iPhone Duo at the left side of the window (see FORK.md).
import { StatusBar, useVerticalBarEdgeIOS } from "expo-status-bar"
import { useLayoutEffect } from "react"
import {
  type EdgeInsets,
  useSafeAreaInsets,
} from "react-native-safe-area-context"
import { Uniwind } from "uniwind"

import { besideStrip } from "./foldRules"

/**
 * What the `-safe` classes keep free. In the left half of Split View iOS puts the strip with the
 * bars' buttons at the left, but there is neither a clock nor a camera in it, so the window says that
 * nothing has to stay free: titles and rows lay under the buttons.
 */
export function safeInsets(insets: EdgeInsets): EdgeInsets {
  return {
    ...insets,
    ...besideStrip(insets, StatusBar.getVerticalBarEdgeIOS()),
  }
}

/** Stands once in the app, and tells the `-safe` classes when the strip changes its side. */
export function StripInsets() {
  const insets = useSafeAreaInsets()
  const strip = useVerticalBarEdgeIOS()
  useLayoutEffect(() => {
    Uniwind.updateInsets({ ...insets, ...besideStrip(insets, strip) })
  }, [insets, strip])
  return null
}
