// LOFI-FORK: the page of the Books player, also while the book is looked up or missing (see
// FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { useLocalSearchParams, useRouter } from "expo-router"
import { BookOpen } from "lucide-react-native"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { Pressable, View } from "react-native"

import { toTheTabs } from "@/apple-look/goToSection"
import { CloseButton } from "@/apple-look/player/PlayerBars"
import { PlayerFrame } from "@/apple-look/player/PlayerFrame"
import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import {
  PictureShape,
  TrackShape,
  TransportShape,
} from "@/apple-look/player/PlayerShapes"
import { pillColor, playerColors } from "@/apple-look/player/playerColors"
import { ROW, WORDS_MAX_SCALE } from "@/apple-look/player/playerPlan"
import { Text } from "@/components/ui/text"
import { useBookPlayerPage } from "@/lofi/bookPlayerPage"
import { SFIcon } from "@/podcasts/SFIcon"
import { useAppDispatch } from "@/store/appState"
import { useGetBookQuery } from "@/store/localApi"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

import { BookPlayer } from "./BookPlayer"
import { CHAPTER_BAR_HEIGHT } from "./ChapterBar"
import { type BookFormat } from "./playingBook"

export function BookPlayerPage() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const {
    uuid,
    format = "readaloud",
    panel,
  } = useLocalSearchParams() as {
    uuid: UUID
    format?: BookFormat
    /** "chapters" opens the page with them. */
    panel?: string
  }
  const {
    data: book,
    isLoading,
    isUninitialized,
  } = useGetBookQuery(uuid ? { uuid } : skipToken)
  const [opened, setOpened] = useState(false)
  useBookPlayerPage()

  useEffect(() => {
    const context = "listening"
    dispatch(bookshelfSlice.actions.playbackSpeedContextChanged({ context }))
  }, [dispatch])
  // A book that is no longer on the phone is not opened: the page says so.
  const isKnown = book !== undefined && book !== null
  useEffect(() => {
    if (!isKnown) return
    dispatch(bookshelfSlice.actions.bookOpened({ bookUuid: uuid, format }))
    setOpened(true)
  }, [dispatch, format, uuid, isKnown])

  // A second tap while the page slides away must not leave the page below as well.
  const closed = useRef(false)
  const close = () => {
    if (closed.current) return
    closed.current = true
    if (router.canGoBack()) router.back()
    else toTheTabs(router, "books")
  }

  if (book) {
    return (
      <BookPlayer
        book={book}
        format={format}
        opened={opened}
        startsWithChapters={panel === "chapters"}
        onClose={close}
      />
    )
  }
  if (isLoading || isUninitialized) {
    return (
      <Without
        title={null}
        picture={(width, height) => (
          <PictureShape width={width} height={height} />
        )}
        track={<TrackShape />}
        transport={<TransportShape />}
        onClose={close}
      />
    )
  }
  return (
    <Without
      title="Book not found"
      picture={(width, height) => <NoBook width={width} height={height} />}
      track={<Sentence words="It may have been removed from this phone." />}
      transport={<GoBack onPress={close} />}
      onClose={close}
    />
  )
}

/** The frame without a book. Everything keeps the place it has with one. */
function Without({
  title,
  picture,
  track,
  transport,
  onClose,
}: {
  /** Null while the book is looked up: its lines keep their place. */
  title: string | null
  picture: (width: number, height: number) => ReactNode
  track: ReactNode
  transport: ReactNode
  onClose: () => void
}) {
  return (
    <PlayerFrame
      testID="books-player"
      colors={playerColors(null)}
      playing={false}
      picture={picture}
      over={title ? null : " "}
      title={title ?? " "}
      second={title ? null : { label: " " }}
      track={track}
      transport={transport}
      middle={{ height: CHAPTER_BAR_HEIGHT, content: null }}
      row={null}
      panel={null}
      onPicture={() => {}}
      close={<CloseButton label="Close the player" onPress={onClose} />}
      onClose={onClose}
    />
  )
}

function NoBook({ width, height }: { width: number; height: number }) {
  const colors = usePlayerColors()
  return (
    <View
      className="items-center justify-center"
      style={{ width, height, backgroundColor: pillColor(colors) }}
    >
      <SFIcon
        name="book.closed"
        size={Math.round(Math.min(width, height) / 4)}
        color={colors.muted}
        fallback={BookOpen}
      />
    </View>
  )
}

function Sentence({ words }: { words: string }) {
  const colors = usePlayerColors()
  return (
    // As high as the track, whose place it has.
    <View
      className="justify-center"
      style={{ height: ROW.track + ROW.times - ROW.timesOver }}
    >
      <Text
        variant="second"
        style={{ color: colors.tint }}
        maxFontSizeMultiplier={WORDS_MAX_SCALE}
      >
        {words}
      </Text>
    </View>
  )
}

function GoBack({ onPress }: { onPress: () => void }) {
  const colors = usePlayerColors()
  return (
    <Pressable
      className="min-h-[50px] items-center justify-center self-center rounded-full px-8 active:opacity-60"
      style={{ backgroundColor: colors.ink }}
      accessibilityRole="button"
      onPress={onPress}
    >
      <Text
        variant="rowTitle"
        style={{ color: colors.bottom }}
        maxFontSizeMultiplier={WORDS_MAX_SCALE}
      >
        Go Back
      </Text>
    </Pressable>
  )
}
