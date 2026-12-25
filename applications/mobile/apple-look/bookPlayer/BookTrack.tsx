// LOFI-FORK: the Books player's track, apart so that only it draws at each tick (see FORK.md).
import { Bookmark, TriangleAlert, Undo2 } from "lucide-react-native"
import { type ReactNode, useMemo } from "react"

import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { PlayerNote } from "@/apple-look/player/PlayerNote"
import { PlayerTrack } from "@/apple-look/player/PlayerTrack"
import { WORDS_MAX_SCALE } from "@/apple-look/player/playerPlan"
import { Text } from "@/components/ui/text"
import {
  clearReturnPosition,
  playerPositionSeeked,
  returnToPreviousPosition,
} from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  getCurrentTrackDuration,
  getCurrentTrackIndex,
  getHumanFormattedRemainingTime,
  getPlaybackRate,
  getPosition,
  getReturnToPosition,
} from "@/store/selectors/bookshelfSelectors"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

import { chapterMarks } from "./bookChapters"
import { getPlayingChapters } from "./playingBook"

/**
 * One file of the book, as before: a chapter, or the whole book where it is a single file. Its
 * chapters are cut into the track, and between the two times stands what is left of the book.
 */
export function BookTrack({
  uuid,
  added,
}: {
  uuid: UUID
  /** Takes the bookmark back that was just set, or null when there is none. */
  added: (() => void) | null
}) {
  const dispatch = useAppDispatch()
  const duration = useAppSelector(getCurrentTrackDuration)
  const position = useAppSelector(getPosition)
  const speed = useAppSelector(getPlaybackRate)
  const chapters = useAppSelector(getPlayingChapters)
  const file = useAppSelector(getCurrentTrackIndex)
  const left = useAppSelector(getHumanFormattedRemainingTime)
  const from = useAppSelector((state) => getReturnToPosition(state, uuid))
  const cuts = useMemo(
    () =>
      duration > 0
        ? chapterMarks(chapters, file)
            .map((seconds) => seconds / duration)
            .filter((share) => share > 0 && share < 1)
        : [],
    [chapters, file, duration],
  )

  let middle: ReactNode = <QuietWords words={`${left} left`} />
  if (added) {
    middle = (
      <PlayerNote
        symbol="bookmark.fill"
        fallback={Bookmark}
        words="Bookmark added"
        actions={[
          {
            label: "Undo",
            accessibilityLabel: "Remove this bookmark again",
            onPress: added,
          },
        ]}
      />
    )
  } else if (from) {
    // After a jump by a chapter, a bookmark or a search.
    middle = (
      <PlayerNote
        symbol="arrow.uturn.backward"
        fallback={Undo2}
        words="Go back to where you were"
        onPress={() => {
          dispatch(
            returnToPreviousPosition({
              bookUuid: uuid,
              timestamp: Date.now(),
            }),
          )
        }}
        actions={[
          {
            label: "Stay",
            accessibilityLabel: "Stay here",
            onPress: () => dispatch(clearReturnPosition({ bookUuid: uuid })),
          },
        ]}
      />
    )
  }
  return (
    <PlayerTrack
      position={position}
      duration={duration > 0 ? duration : null}
      speed={speed}
      cuts={cuts}
      middle={middle}
      middleWide={added !== null || from !== null}
      onSeek={(seconds) => {
        // The track stays where the finger left it. The player says so itself a moment later.
        dispatch(
          bookshelfSlice.actions.audioPositionChanged({ position: seconds }),
        )
        dispatch(playerPositionSeeked({ progress: seconds }))
      }}
    />
  )
}

/** For `track` when the book's files did not open. */
export function NotOpened({ onAgain }: { onAgain: () => void }) {
  return (
    <PlayerTrack
      position={0}
      duration={null}
      onSeek={() => {}}
      middleWide
      middle={
        <PlayerNote
          symbol="exclamationmark.triangle.fill"
          fallback={TriangleAlert}
          words="This book would not open"
          actions={[{ label: "Try again", onPress: onAgain }]}
        />
      }
    />
  )
}

function QuietWords({ words }: { words: string }) {
  const colors = usePlayerColors()
  return (
    <Text
      variant="time"
      className="text-center"
      style={{ color: colors.tint }}
      numberOfLines={1}
      maxFontSizeMultiplier={WORDS_MAX_SCALE}
    >
      {words}
    </Text>
  )
}
