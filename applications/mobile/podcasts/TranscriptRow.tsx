// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { memo } from "react"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { type TranscriptLine } from "@/modules/podcasts/transcriptFormats"
import { lineTimeLabel } from "@/modules/podcasts/transcriptLines"

import { PressableScale } from "./PressableScale"
import { useSheet } from "./playerSheetContext"
import { rowPress } from "./rowPress"

/**
 * One line of the transcript, with its speaker's name above it where the speaker changes. The
 * playing line is bold and bright, a search match is bright on a yellow wash (a stronger one for
 * the match being looked at) and a tap plays from the line.
 */
export const TranscriptRow = memo(function TranscriptRow({
  line,
  showSpeaker,
  active,
  matched,
  focused,
  onPress,
}: {
  line: TranscriptLine
  showSpeaker: boolean
  active: boolean
  matched: boolean
  focused: boolean
  onPress: (line: TranscriptLine) => void | Promise<void>
}) {
  const sheet = useSheet()
  return (
    <View>
      {showSpeaker ? (
        <Text
          className="pt-4 pb-1 text-sm font-semibold"
          style={{ color: sheet.muted }}
        >
          {line.speaker}
        </Text>
      ) : null}
      <PressableScale
        size="row"
        className={rowPress(sheet.ink)}
        accessibilityRole="button"
        accessibilityLabel={`${lineTimeLabel(line.start)}. ${line.text}`}
        accessibilityHint="Plays from here"
        accessibilityState={{ selected: active }}
        onPress={() => void onPress(line)}
      >
        <View
          className={`rounded-xl px-2 py-2 ${
            focused ? "bg-yellow-300/30" : matched ? "bg-yellow-300/15" : ""
          }`}
        >
          <Text
            className={`text-lg leading-7 ${active ? "font-semibold" : ""}`}
            style={{ color: active || matched ? sheet.ink : sheet.muted }}
          >
            {line.text}
          </Text>
        </View>
      </PressableScale>
    </View>
  )
})
