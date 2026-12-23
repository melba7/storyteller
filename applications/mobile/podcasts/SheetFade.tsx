// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { View } from "react-native"

import { blendOver } from "@/modules/podcasts/artworkTint"

import { useSheet } from "./playerSheetContext"

/** How high the fade is. A list keeps as much room under its last row. */
const FADE = 24

/**
 * The lower end of a list on the player's sheet or the transcript's page: the rows fade into the
 * background there. They were cut off in the middle of a cover or a line, right above the title.
 */
export function SheetFade({ at }: { at: number }) {
  const sheet = useSheet()
  // The background's own colour at this height of the page (0 is its top, 1 its bottom).
  const color = blendOver(sheet.bottom, sheet.top, Math.min(1, at))
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: FADE,
        backgroundImage: `linear-gradient(180deg, ${color}00, ${color})`,
      }}
    />
  )
}
