// LOFI-FORK: the page of the Books player, also while the book is looked up or missing (see
// FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useEffect, useRef, useState } from "react"
import { View } from "react-native"

import { toTheTabs } from "@/apple-look/goToSection"
import { CloseButton } from "@/apple-look/player/PlayerBars"
import { PlayerFrame } from "@/apple-look/player/PlayerFrame"
import {
  PictureShape,
  TrackShape,
  TransportShape,
} from "@/apple-look/player/PlayerShapes"
import { playerColors } from "@/apple-look/player/playerColors"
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
  if (isLoading || isUninitialized) return <Opening onClose={close} />
  return (
    <BookTrouble
      problem="missing"
      colors={playerColors(null)}
      ways={{ action: { label: "Go Back", onPress: close } }}
      onClose={close}
    />
  )
}

/** While the book is looked up. Everything keeps the place it has with one. */
function Opening({ onClose }: { onClose: () => void }) {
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
      panel={null}
      onPicture={() => {}}
      close={<CloseButton label="Close the player" onPress={onClose} />}
      onClose={onClose}
    />
  )
}
