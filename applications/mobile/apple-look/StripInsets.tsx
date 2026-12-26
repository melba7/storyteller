// LOFI-FORK: the strip of an iPhone Duo at the left side of the window (see FORK.md).
import { type VerticalBarEdgeIOS, useVerticalBarEdgeIOS } from "expo-status-bar"
import { useLayoutEffect } from "react"
import {
  type EdgeInsets,
  useSafeAreaInsets,
} from "react-native-safe-area-context"
import { Uniwind } from "uniwind"

import { besideStrip } from "./foldRules"

/**
 * Where the strip was when iOS told last. To ask for it (`StatusBar.getVerticalBarEdgeIOS`) makes
 * JavaScript wait for the main thread, which iOS holds for half a second and more while an iPhone
 * Duo is being opened.
 */
let told: VerticalBarEdgeIOS | null = null

/**
 * What the `-safe` classes keep free. In the left half of Split View iOS puts the strip with the
 * bars' buttons at the left, but there is neither a clock nor a camera in it, so the window says that
 * nothing has to stay free: titles and rows lay under the buttons.
 */
export function safeInsets(insets: EdgeInsets): EdgeInsets {
  return { ...insets, ...besideStrip(insets, told) }
}

/** Stands once in the app, and tells the `-safe` classes when the strip changes its side. */
export function StripInsets() {
  const insets = useSafeAreaInsets()
  const strip = useVerticalBarEdgeIOS()
  useLayoutEffect(() => {
    told = strip
    Uniwind.updateInsets(safeInsets(insets))
  }, [insets, strip])
  return null
}
