// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Pressable, View } from "react-native"

import { NOTE_HEIGHT } from "@/apple-look/player/noteLook"
import { AD_COLOR } from "@/apple-look/player/playerColors"
import { Text } from "@/components/ui/text"
import {
  ASK_NOTE_TEXT,
  ASK_NO_ACCESSIBILITY,
  ASK_NO_LABEL,
  ASK_YES_ACCESSIBILITY,
  ASK_YES_LABEL,
} from "@/modules/podcasts/askNote"
import { NOTE_MAX_SCALE } from "@/modules/podcasts/noteSlot"
import type { SheetColors } from "@/modules/podcasts/playerSheet"

/**
 * "Is this an ad?" with Skip (it is one) and Not an Ad, while the playhead is in a stretch the phone
 * is not sure about. In the look of the player's other notes (apple-look/player/PlayerNote.tsx).
 * `onAnswer` gets true for Skip and false for Not an Ad.
 */
export function AskAdNoteView({
  sheet,
  onAnswer,
}: {
  sheet: SheetColors
  onAnswer: (isAd: boolean) => void
}) {
  return (
    <View
      className="max-w-full flex-row items-center rounded-full px-3"
      style={{ minHeight: NOTE_HEIGHT, backgroundColor: sheet.rest }}
    >
      <Text
        variant="caption"
        maxFontSizeMultiplier={NOTE_MAX_SCALE}
        className="shrink"
        style={{ color: sheet.ink }}
        numberOfLines={1}
      >
        {ASK_NOTE_TEXT}
      </Text>
      <Pressable
        className="justify-center pl-4 active:opacity-60"
        hitSlop={SLOP}
        accessibilityRole="button"
        accessibilityLabel={ASK_NO_ACCESSIBILITY}
        onPress={() => onAnswer(false)}
      >
        <Text
          variant="pill"
          style={{ color: sheet.ink }}
          maxFontSizeMultiplier={NOTE_MAX_SCALE}
        >
          {ASK_NO_LABEL}
        </Text>
      </Pressable>
      <Pressable
        className="justify-center pl-4 active:opacity-60"
        hitSlop={SLOP}
        accessibilityRole="button"
        accessibilityLabel={ASK_YES_ACCESSIBILITY}
        onPress={() => onAnswer(true)}
      >
        <Text
          variant="pill"
          style={{ color: AD_COLOR }}
          maxFontSizeMultiplier={NOTE_MAX_SCALE}
        >
          {ASK_YES_LABEL}
        </Text>
      </Pressable>
    </View>
  )
}

/** The words are 18 points high, and a finger gets the row they stand in. */
const SLOP = { top: 12, bottom: 12, right: 8 }
