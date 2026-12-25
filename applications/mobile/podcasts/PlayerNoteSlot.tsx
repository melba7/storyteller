// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { CircleAlert, FastForward, TriangleAlert } from "lucide-react-native"
import { type ReactNode, useEffect } from "react"
import { AccessibilityInfo, Pressable } from "react-native"

import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { PlayerNote } from "@/apple-look/player/PlayerNote"
import { WORDS_MAX_SCALE } from "@/apple-look/player/playerPlan"
import { Text } from "@/components/ui/text"
import { skipNoteBackLabels, skipNoteUndoLabel } from "@/modules/podcasts/ads"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import { adFindingMoves, noteToShow } from "@/modules/podcasts/noteSlot"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import { skipNoteLine } from "@/modules/podcasts/skipAdLook"

import { AskAdNoteView } from "./AskAdNote"
import { useAdFindingLine } from "./useAdFindingLine"
import { pressAskAnswer, useAskNote } from "./useAskNote"
import { useMissedNote } from "./useMissedNote"
import { pressBack, pressUndo, useSkipNote } from "./useSkipNote"

/**
 * What stands between the two times, one thing at a time and the most pressing first: an error,
 * "Skipped a 33 s ad" with Undo, the question about a stretch the phone is not sure of, the note
 * of a missed ad, a notice, and how ad finding goes while it is at work. Otherwise it is the
 * chapter that plays, which opens the chapters. The row is always there, so nothing moves.
 *
 * `wide` says that the times make room for it.
 */
export function usePlayerNote(
  episode: Pick<StoredEpisode, "id">,
  show: Show | null,
  chapter: string | null,
  onChapters: () => void,
): { node: ReactNode; wide: boolean } {
  const colors = usePlayerColors()
  const error = usePlayerValue((v) => v.error)
  const notice = usePlayerValue((v) => v.notice)
  const ask = useAskNote()
  const skipped = useSkipNote()
  const missed = useMissedNote()
  const line = useAdFindingLine(episode, show)
  const status = adFindingMoves(line) ? line : ""
  // VoiceOver does not read a live region, so these are announced when they appear.
  const said = error ?? notice
  useEffect(() => {
    if (said) AccessibilityInfo.announceForAccessibility(said)
  }, [said])

  if (error) {
    return {
      node: (
        <PlayerNote
          symbol="exclamationmark.triangle.fill"
          fallback={TriangleAlert}
          words={error}
          lines={2}
        />
      ),
      wide: true,
    }
  }
  const choice = noteToShow({
    ask: ask !== null,
    skipped: skipped !== null,
    missed: missed !== null,
    notice,
    status,
  })
  if (choice === "skipped" && skipped) {
    const back = skipNoteBackLabels()
    return {
      node: (
        <PlayerNote
          ad
          symbol="forward.end.fill"
          fallback={FastForward}
          words={skipNoteLine(skipped)}
          actions={[
            // The ad that ended the episode before has only the way back to it.
            ...(skipped.ended
              ? []
              : [
                  {
                    label: back.text,
                    accessibilityLabel: back.accessibility,
                    onPress: pressBack,
                  },
                ]),
            {
              label: "Undo",
              accessibilityLabel: skipNoteUndoLabel(skipped),
              onPress: pressUndo,
            },
          ]}
        />
      ),
      wide: true,
    }
  }
  if (choice === "ask") {
    return {
      node: <AskAdNoteView sheet={colors} onAnswer={pressAskAnswer} />,
      wide: true,
    }
  }
  if (choice === "missed" && missed) {
    return {
      node: (
        <PlayerNote
          ad
          symbol="forward.end.fill"
          fallback={FastForward}
          words={missed.text}
        />
      ),
      wide: true,
    }
  }
  if (choice === "notice") {
    return {
      node: (
        <PlayerNote
          symbol="info.circle.fill"
          fallback={CircleAlert}
          words={notice ?? ""}
          lines={2}
        />
      ),
      wide: true,
    }
  }
  if (choice === "status") {
    return { node: <QuietLine words={status} />, wide: false }
  }
  return {
    node:
      chapter === null ? null : (
        <QuietLine
          words={chapter}
          label={`Chapter ${chapter}. Show all chapters`}
          onPress={onChapters}
        />
      ),
    wide: false,
  }
}

/** Plain words in line with the times. */
function QuietLine({
  words,
  label,
  onPress,
}: {
  words: string
  label?: string
  onPress?: () => void
}) {
  const colors = usePlayerColors()
  return (
    <Pressable
      disabled={!onPress}
      accessible
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={label ?? words}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 20, left: 8, right: 8 }}
    >
      <Text
        variant="time"
        className="text-center"
        style={{ color: colors.tint, fontVariant: ["tabular-nums"] }}
        numberOfLines={1}
        maxFontSizeMultiplier={WORDS_MAX_SCALE}
      >
        {words}
      </Text>
    </Pressable>
  )
}
