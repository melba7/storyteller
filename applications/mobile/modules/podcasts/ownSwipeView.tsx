// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Goes around a row that swipes to the right, so that such a swipe does not go back a page
// (OwnSwipeView.swift). Not imported by any test, because the native view is not there.
import { requireNativeViewManager } from "expo-modules-core"
import type { ComponentType } from "react"
import { View, type ViewProps } from "react-native"

import { Podcasts } from "./index"

type OwnSwipeViewProps = ViewProps & {
  /** False while the row does not swipe; a swipe to the right then goes back. */
  swipes?: boolean
}

/** An ordinary view where the native module is missing (Android, the web). */
export const OwnSwipeView: ComponentType<OwnSwipeViewProps> =
  Podcasts === null ? View : requireNativeViewManager("OwnSwipe")
