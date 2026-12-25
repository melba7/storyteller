// LOFI-FORK: the page of the Books player, also while the book is looked up or missing (see
// FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useEffect, useRef, useState } from "react"
import { View } from "react-native"

import { useStandingFold } from "@/apple-look/Halves"
import { toTheTabs } from "@/apple-look/goToSection"
import { CloseButton } from "@/apple-look/player/PlayerBars"
import { PlayerFrame } from "@/apple-look/player/PlayerFrame"
import {
  PictureShape,
  TrackShape,
  TransportShape,
} from "@/apple-look/player/PlayerShapes"
import { playerColors } from "@/apple-look/player/playerColors"
import { usePanelBeside } from "@/apple-look/player/usePanelBeside"
import { useBookPlayerPage } from "@/lofi/bookPlayerPage"
import { useAppDispatch } from "@/store/appState"
import { useGetBookQuery } from "@/store/localApi"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

import { BookPlayer } from "./BookPlayer"
import { BookTrouble } from "./BookTrouble"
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

  const startsWithChapters = panel === "chapters"
  if (book) {
    return (
      <BookPlayer
        book={book}
        format={format}
        opened={opened}
        startsWithChapters={startsWithChapters}
        onClose={close}
      />
    )
  }
  if (isLoading || isUninitialized) {
    return <Opening startsWithChapters={startsWithChapters} onClose={close} />
  }
  return (
    <BookTrouble
      problem="missing"
      colors={playerColors(null)}
      onClose={close}
    />
  )
}

/** While the book is looked up. Everything keeps the place it has with one. */
function Opening({
  startsWithChapters,
  onClose,
}: {
  startsWithChapters: boolean
  onClose: () => void
}) {
  // Nearly every book has chapters, so they have their place already.
  const shown = usePanelBeside<"chapters">({
    half: "books",
    subject: "",
    beside: useStandingFold() !== null,
    chosen: startsWithChapters ? "chapters" : null,
    first: "chapters",
    has: () => true,
  })
  return (
    <PlayerFrame
      testID="books-player"
      colors={playerColors(null)}
      playing={false}
      picture={(width, height) => (
        <PictureShape width={width} height={height} />
      )}
      over=" "
      title=" "
      second={{ label: " " }}
      track={<TrackShape />}
      transport={<TransportShape />}
      middle={<View />}
      row={null}
      panel={
        shown === "chapters"
          ? { key: "chapters", heading: "Chapters", children: null }
          : null
      }
      onPicture={() => {}}
      close={<CloseButton label="Close the player" onPress={onClose} />}
      onClose={onClose}
    />
  )
}
