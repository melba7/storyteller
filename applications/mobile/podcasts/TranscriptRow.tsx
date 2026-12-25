// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { memo } from "react"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { type TranscriptLine } from "@/modules/podcasts/transcriptFormats"
import { lineTimeLabel } from "@/modules/podcasts/transcriptLines"

import { PressableScale } from "./PressableScale"
import { useSheet } from "./playerSheetContext"
import { rowPress } from "./rowPress"

/** The words follow the phone's text size up to here, where a narrow column holds two of them. */
const READ_MAX_SCALE = 2

/**
 * One line of the transcript, with its speaker's name over it where the speaker changes. The
 * spoken line is white and the others are quiet, in the same letters, so that nothing moves when
 * the next one is spoken. A line the search found lies on a wash, the one looked at on a stronger
 * one. A tap plays from the line.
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
          variant="caption"
          className="pt-5 pb-1 font-semibold"
          style={{ color: sheet.tint }}
          maxFontSizeMultiplier={READ_MAX_SCALE}
        >
          {line.speaker}
        </Text>
      ) : null}
      <PressableScale
        size="row"
        // The wash stands out at both sides, so the words begin where everything else does.
        className={`-mx-2.5 ${rowPress(sheet.ink)}`}
        accessibilityRole="button"
        accessibilityLabel={`${lineTimeLabel(line.start)}. ${line.text}`}
        accessibilityHint="Plays from here"
        accessibilityState={{ selected: active }}
        onPress={() => void onPress(line)}
      >
        <View
          className="rounded-xl px-2.5 py-2"
          style={
            focused
              ? { backgroundColor: `${sheet.ink}47` }
              : matched
                ? { backgroundColor: `${sheet.ink}1f` }
                : null
          }
        >
          <Text
            variant="headline"
            className="leading-[27px] font-semibold"
            style={{ color: active || matched ? sheet.ink : sheet.tint }}
            maxFontSizeMultiplier={READ_MAX_SCALE}
          >
            {line.text}
          </Text>
        </View>
      </PressableScale>
    </View>
  )
})
