// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Goes around a row that swipes to the right, so that such a swipe does not go back a page, and
// opens iOS's own menu when the row or tile in it is held (OwnSwipeView.swift). Not imported by any
// test, because the native view is not there.
import {
  requireNativeViewManager,
  requireOptionalNativeModule,
} from "expo-modules-core"
import type { ComponentType } from "react"
import { type ColorValue, View, type ViewProps } from "react-native"

import { Podcasts } from "./index"

type OwnSwipeViewProps = ViewProps & {
  /** False while the row does not swipe; a swipe to the right then goes back. */
  swipes?: boolean
  /** The entries of the menu that opens on holding, as JSON (a list of `TapMenuEntry`). */
  hold?: string | undefined
  /** A colour for the entries' symbols; the system's when left out. */
  holdTint?: ColorValue | undefined
  /** What lies behind the row while it is lifted. A row has no ground of its own. */
  holdGround?: ColorValue | undefined
  /** How far that ground goes past it at the sides (12) and over and under it (0). */
  holdMargin?: number
  holdOver?: number
  /** The ground's corners (20). */
  holdCorner?: number
  /** The id of the entry that was chosen, or "open" for a tap on what was lifted. */
  onHold?: (event: { nativeEvent: { id: string } }) => void
}

/** An ordinary view where the native module is missing (Android, the web). */
export const OwnSwipeView: ComponentType<OwnSwipeViewProps> =
  Podcasts === null ? View : requireNativeViewManager("OwnSwipe")

/** Whether this build opens a menu on holding. One older than its JavaScript does not. */
export const HOLDS: boolean =
  requireOptionalNativeModule<{ holds?: boolean }>("OwnSwipe")?.holds === true
