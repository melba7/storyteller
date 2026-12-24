// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Pressable, View, useWindowDimensions } from "react-native"

import { Text } from "@/components/ui/text"
import {
  skipNoteBackLabels,
  skipNoteText,
  skipNoteUndoLabel,
} from "@/modules/podcasts/ads"
import { NOTE_MAX_SCALE, NOTE_SLOP } from "@/modules/podcasts/noteSlot"

import { useSheet } from "./playerSheetContext"
import { pressBack, pressUndo, useSkipNote } from "./useSkipNote"

/**
 * "Skipped ad (1:05)" with Undo (it was no ad) and Back 10 s (the skip went too far), for a few
 * seconds after the player skips an ad. When the ad ended its episode, the note stands over the
 * next one: "Skipped last ad of The Daily (1:05)", with only the Undo, which goes back there.
 */
export function SkippedAdNote() {
  const note = useSkipNote()
  const sheet = useSheet()
  const { fontScale } = useWindowDimensions()
  if (note === null) return null
  const back = skipNoteBackLabels()
  return (
    <View
      className="w-full flex-row items-center justify-between gap-3 rounded-full py-1 pr-1 pl-5"
      style={{ backgroundColor: sheet.rest }}
      accessibilityLiveRegion="polite"
    >
      <Text
        maxFontSizeMultiplier={NOTE_MAX_SCALE}
        className="flex-1 text-sm font-medium"
        style={{ color: sheet.ink }}
        // The two buttons leave little room: the words get smaller instead of being cut, and with
        // larger text or a show's name they take a second line, or they would end up smaller than
        // ever.
        numberOfLines={fontScale > 1 || note.ended ? 2 : 1}
        adjustsFontSizeToFit
      >
        {skipNoteText(note)}
      </Text>
      <View className="flex-row items-center gap-1">
        {note.ended ? null : (
          <Pressable
            className="rounded-full px-3 py-2 active:opacity-80"
            hitSlop={NOTE_SLOP}
            accessibilityRole="button"
            accessibilityLabel={back.accessibility}
            onPress={pressBack}
          >
            <Text
              className="text-sm font-semibold"
              style={{ color: sheet.ink }}
              maxFontSizeMultiplier={NOTE_MAX_SCALE}
            >
              {back.text}
            </Text>
          </Pressable>
        )}
        <Pressable
          className="rounded-full px-4 py-2 active:opacity-80"
          style={{ backgroundColor: sheet.ink }}
          hitSlop={NOTE_SLOP}
          accessibilityRole="button"
          accessibilityLabel={skipNoteUndoLabel(note)}
          onPress={pressUndo}
        >
          <Text
            className="text-sm font-semibold"
            style={{ color: sheet.top }}
            maxFontSizeMultiplier={NOTE_MAX_SCALE}
          >
            Undo
          </Text>
        </Pressable>
      </View>
    </View>
  )
}
