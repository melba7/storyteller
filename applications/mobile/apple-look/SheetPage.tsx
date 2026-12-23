// LOFI-FORK: the page of a sheet, clear of the camera and of the iPhone Duo's strip (see FORK.md).
import { View, type ViewProps } from "react-native"
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context"

import { clearAround } from "./sheetFrame"

/**
 * It has its own safe-area provider, as the podcasts' sheets do. The strip of a closed iPhone Duo
 * and the camera of a phone on its side lie over a sheet, but on an open Duo the sheet stands in
 * the middle, clear of the bar at the window's side. The rows in it keep their own 16 pt.
 */
export function SheetPage(props: ViewProps) {
  return (
    <SafeAreaProvider>
      <Page {...props} />
    </SafeAreaProvider>
  )
}

function Page({ style, ...props }: ViewProps) {
  return (
    <View {...props} style={[style, clearAround(useSafeAreaInsets(), 16)]} />
  )
}
