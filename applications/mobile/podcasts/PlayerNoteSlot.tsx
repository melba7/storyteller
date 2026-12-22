// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useEffect } from "react"
import { AccessibilityInfo, View, useWindowDimensions } from "react-native"

import { Text } from "@/components/ui/text"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import {
  NOTE_MAX_SCALE,
  noteSlotHeight,
  noteToShow,
  slotKeepsHeight,
} from "@/modules/podcasts/noteSlot"

import { AdFindingLine, useAdFindingLine } from "./AdFindingLine"
import { AskAdNote } from "./AskAdNote"
import { MissedAdNote } from "./MissedAdNote"
import { SkippedAdNote } from "./SkippedAdNote"
import { useSheet } from "./playerSheetContext"
import { useAskNote } from "./useAskNote"
import { useMissedNote } from "./useMissedNote"
import { useSkipNote } from "./useSkipNote"

/**
 * The one place between the seek bar and the transport row for the notes that come and go: the
 * question, "Skipped ad" with Undo, the missed-ad note, a plain `notice` and the quiet ad status
 * line. Its height is fixed for the text size and it is always drawn, so the controls around it
 * never move. Only one note shows at a time, the most pressing first (see `noteToShow`).
 *
 * `notice` is plain text for the listener, shown in the ink colour on one or two centred lines.
 */
export function PlayerNoteSlot({
  episode,
  show,
  notice = null,
  compact = false,
  quietLine = true,
}: {
  episode: Pick<StoredEpisode, "id">
  show: Show | null
  notice?: string | null
  /** Short of height: the slot takes room only while a note shows. */
  compact?: boolean
  /** Whether the quiet ad status line shows too. */
  quietLine?: boolean
}) {
  const { fontScale } = useWindowDimensions()
  const sheet = useSheet()
  const ask = useAskNote() !== null
  const skipped = useSkipNote() !== null
  const missed = useMissedNote() !== null
  const status = useAdFindingLine(episode, show)
  const choice = noteToShow({
    ask,
    skipped,
    missed,
    notice,
    status: quietLine ? status : "",
  })
  // VoiceOver does not read a live region, so the notice is announced when it appears.
  useEffect(() => {
    if (notice) AccessibilityInfo.announceForAccessibility(notice)
  }, [notice])
  const height =
    slotKeepsHeight(compact) || choice !== "none"
      ? noteSlotHeight(fontScale)
      : 0
  return (
    <View className="w-full justify-center" style={{ height }}>
      {choice === "ask" ? (
        <AskAdNote />
      ) : choice === "skipped" ? (
        <SkippedAdNote />
      ) : choice === "missed" ? (
        <MissedAdNote />
      ) : choice === "notice" ? (
        <Text
          className="text-center text-xs"
          style={{ color: sheet.ink }}
          numberOfLines={2}
          maxFontSizeMultiplier={NOTE_MAX_SCALE}
          accessibilityLabel={notice ?? undefined}
          accessibilityLiveRegion="polite"
        >
          {notice}
        </Text>
      ) : choice === "status" ? (
        <AdFindingLine line={status} />
      ) : null}
    </View>
  )
}
