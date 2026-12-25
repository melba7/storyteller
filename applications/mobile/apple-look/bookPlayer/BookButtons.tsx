// LOFI-FORK: the Books player's five buttons, the chapter pill and the last row (see FORK.md).
import {
  AudioLines,
  Bookmark,
  BookOpen,
  List,
  RotateCcw,
  RotateCw,
} from "lucide-react-native"

import { PlayerRow } from "@/apple-look/player/PlayerRow"
import { PlayerTransport } from "@/apple-look/player/PlayerTransport"
import { speedWord } from "@/apple-look/player/speedSteps"
import { sleepSpoken } from "@/apple-look/sleepChoices"
import { openSleep, useBookSleepLeft } from "@/lofi/useBookSleep"
import { type useBookSounds } from "@/lofi/useBookSounds"
import { openBookSpeed } from "@/lofi/useBookSpeed"
import { AirPlayView } from "@/modules/podcasts/airPlayView"
import { Storyteller } from "@/modules/readium"
import { AirPlayButton } from "@/podcasts/AirPlayButton"
import { useAppSelector } from "@/store/appState"
import {
  getIsAudioLoading,
  getIsPlaying,
  getPlaybackRate,
} from "@/store/selectors/bookshelfSelectors"
import { type UUID } from "@/uuid"

import { ChapterBar } from "./ChapterBar"
import { chapterAfter } from "./bookChapters"
import { useChapterMoves, usePlayingChapter } from "./useChapterMoves"

/** Speed, back 15, play or pause, forward 30 and the sleep timer. */
export function BookTransport({
  uuid,
  ready,
  onOpen,
}: {
  uuid: UUID
  /** Until then the player still has the book before, or none. */
  ready: boolean
  /** Opens a book that did not open the first time. */
  onOpen: () => void
}) {
  const playing = useAppSelector(getIsPlaying)
  const loading = useAppSelector(getIsAudioLoading)
  const speed = useAppSelector(getPlaybackRate)
  const left = useBookSleepLeft()
  const skip = (seconds: number) => () => {
    if (ready) void Storyteller.seekBy(seconds)
  }
  return (
    <PlayerTransport
      speed={{
        text: speedWord(speed),
        label: `Playback speed, ${speed} times`,
        onPress: () => openBookSpeed(uuid),
      }}
      back={{
        symbol: "gobackward.15",
        fallback: RotateCcw,
        badge: 15,
        label: "Back 15 seconds",
        onPress: skip(-15),
      }}
      playing={ready && playing}
      buffering={loading}
      onPlay={() => {
        if (loading) return
        if (!ready) onOpen()
        else if (playing) void Storyteller.pause()
        else void Storyteller.play(true)
      }}
      forward={{
        symbol: "goforward.30",
        fallback: RotateCw,
        badge: 30,
        label: "Forward 30 seconds",
        onPress: skip(30),
      }}
      sleep={{
        // Whole minutes, as in Podcasts. The sheet has the seconds.
        text:
          left === null ? undefined : `${Math.max(1, Math.ceil(left / 60))}m`,
        label:
          left === null
            ? "Sleep timer"
            : `Sleep timer, ${sleepSpoken(left)} left`,
        onPress: openSleep,
      }}
    />
  )
}

/** The chapter that plays, with the way to the one before and the next. */
export function BookChapterBar({
  ready,
  open,
  onChapters,
}: {
  ready: boolean
  open: boolean
  onChapters: () => void
}) {
  const { chapters, index } = usePlayingChapter()
  const { goBack, goOn } = useChapterMoves()
  // A book without a list of contents goes on by its files.
  const last = index >= 0 && chapterAfter(chapters, index) === null
  return (
    <ChapterBar
      title={ready ? chapters[index]?.title : undefined}
      open={open}
      onChapters={onChapters}
      onBack={() => {
        if (ready) goBack()
      }}
      onOn={ready && !last ? goOn : null}
    />
  )
}

/** Read, AirPlay, Sounds and Chapters. A book that is only heard has its bookmark here instead. */
export function BookPlayerRow({
  title,
  sounds,
  chapters,
  marked,
  onRead,
  onBookmark,
  onChapters,
}: {
  title: string
  sounds: ReturnType<typeof useBookSounds>
  /** The chapters are shown. */
  chapters: boolean
  /** A bookmark stands at the present place. */
  marked: boolean
  /** Null for a book without text. */
  onRead: (() => void) | null
  onBookmark: () => void
  onChapters: () => void
}) {
  return (
    <PlayerRow
      items={[
        onRead
          ? {
              key: "read",
              symbol: "book",
              fallback: BookOpen,
              label: `Read ${title}`,
              onPress: onRead,
            }
          : {
              key: "bookmark",
              symbol: marked ? "bookmark.fill" : "bookmark",
              fallback: Bookmark,
              label: marked ? "Remove bookmark" : "Add bookmark",
              onPress: onBookmark,
            },
        ...(AirPlayView === null
          ? []
          : [{ key: "airplay", node: <AirPlayButton /> }]),
        ...(sounds.offered
          ? [
              {
                key: "sounds",
                symbol: sounds.on
                  ? ("waveform" as const)
                  : ("waveform.slash" as const),
                fallback: AudioLines,
                label: sounds.label,
                onPress: sounds.open,
              },
            ]
          : []),
        {
          key: "chapters",
          symbol: "list.bullet",
          fallback: List,
          label: "Chapters",
          lit: chapters,
          onPress: onChapters,
        },
      ]}
    />
  )
}
