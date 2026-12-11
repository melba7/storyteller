// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { NOTE_MAX_SCALE } from "@/modules/podcasts/noteSlot"

import { useSheet } from "./playerSheetContext"
import { useMissedNote } from "./useMissedNote"

/** "Jumped 30 seconds. Noted as a missed ad.", in the style of the skipped-ad note. */
export function MissedAdNote() {
  const note = useMissedNote()
  const sheet = useSheet()
  if (note === null) return null
  return (
    <View
      className="w-full justify-center rounded-full px-5 py-2"
      style={{ backgroundColor: sheet.rest }}
      accessibilityLiveRegion="polite"
    >
      <Text
        maxFontSizeMultiplier={NOTE_MAX_SCALE}
        className="text-sm font-medium"
        style={{ color: sheet.ink }}
        numberOfLines={2}
      >
        {note.text}
      </Text>
    </View>
  )
}
