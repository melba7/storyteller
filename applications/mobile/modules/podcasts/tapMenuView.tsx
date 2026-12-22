// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The clear button that opens iOS's own menu, a native view (TapMenuView.swift). Only on iOS,
// where the module exists. Not imported by any test, because the native view is not there.
import { requireNativeViewManager } from "expo-modules-core"
import type { ComponentType } from "react"
import type { ColorValue, StyleProp, ViewStyle } from "react-native"

import { Podcasts } from "./index"

type TapMenuViewProps = {
  /** The entries as JSON, a list of `TapMenuEntry`. */
  entries: string
  /** What VoiceOver says for the button. */
  label?: string | undefined
  disabled?: boolean
  /** A colour for the entries' symbols; the system's when left out. */
  tint?: ColorValue | undefined
  onSelect: (event: { nativeEvent: { id: string } }) => void
  style?: StyleProp<ViewStyle>
}

/** The menu button, or null where the native module is missing (Android, the web). */
export const TapMenuView: ComponentType<TapMenuViewProps> | null =
  Podcasts === null ? null : requireNativeViewManager("TapMenu")
