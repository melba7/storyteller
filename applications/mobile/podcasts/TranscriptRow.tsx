// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { memo } from "react"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { type TranscriptLine } from "@/modules/podcasts/transcriptFormats"
import { lineTimeLabel, partsOfLine } from "@/modules/podcasts/transcriptLines"

import { PressableScale } from "./PressableScale"
import { useSheet } from "./playerSheetContext"
import { rowPress } from "./rowPress"

/** The words follow the phone's text size up to here, where a narrow column holds two of them. */
const READ_MAX_SCALE = 2
/** The face of a book, 22 with a pitch of 30: these are pages to read. */
const READ = "leading-[26.83px] font-normal"
const SERIF = "ui-serif"

/**
 * One line of the transcript, with its speaker's name over it where the speaker changes. The
 * spoken line is white and the others are quiet, in the same letters, so that nothing moves when
 * the next one is spoken. In a line the search found, the words themselves are white, and those of
 * the line one looks at are marked as chosen words are. A tap plays from the line.
 */
export const TranscriptRow = memo(function TranscriptRow({
  line,
  showSpeaker,
  active,
  find,
  focused,
  onPress,
}: {
  line: TranscriptLine
  showSpeaker: boolean
  active: boolean
  /** What the search found in this line, or nothing. */
  find: string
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
        <View className="px-2.5 py-2">
          <Text
            variant="heading"
            role="none"
            className={READ}
            style={{
              color: active ? sheet.ink : sheet.tint,
              fontFamily: SERIF,
            }}
            maxFontSizeMultiplier={READ_MAX_SCALE}
          >
            {find === ""
              ? line.text
              : partsOfLine(line.text, find).map(({ text, found }, index) =>
                  found ? (
                    <Text
                      key={index}
                      variant="heading"
                      role="none"
                      className={READ}
                      maxFontSizeMultiplier={READ_MAX_SCALE}
                      style={{
                        color: sheet.ink,
                        fontFamily: SERIF,
                        ...(focused
                          ? { backgroundColor: `${sheet.ink}4d` }
                          : null),
                      }}
                    >
                      {text}
                    </Text>
                  ) : (
                    text
                  ),
                )}
          </Text>
        </View>
      </PressableScale>
    </View>
  )
})
