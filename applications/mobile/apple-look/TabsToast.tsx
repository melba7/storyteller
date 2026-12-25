// LOFI-FORK: the short line over the tabs that says what was just done (see FORK.md).
import { View } from "react-native"

import { ToastHost } from "./Toast"
import { useWindowFrame } from "./WindowFrame"
import { useOverTabs } from "./overTabs"

/** How far the line stands above the mini player. */
const GAP = 12

/** In the middle of the page beside an iPhone Duo's strip. All but its Undo lets a touch through. */
export function TabsToast() {
  const { left, right } = useWindowFrame()
  const over = useOverTabs()
  return (
    <View
      pointerEvents="box-none"
      className="absolute top-0 bottom-0"
      style={{ left, right }}
    >
      <ToastHost bottom={over + GAP} />
    </View>
  )
}
