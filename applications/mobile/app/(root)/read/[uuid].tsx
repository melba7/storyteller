// LOFI-FORK: our own useIsFocused tells late, and the page was made anew after each of its sheets
import { useIsFocused, useLocalSearchParams, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { useEffect, useState } from "react"

import { ReaderTheme } from "@/apple-look/ReaderTheme" // LOFI-FORK
import { ReaderWaiting } from "@/apple-look/reader/ReaderWaiting" // LOFI-FORK
import { Epub } from "@/components/Epub"
import { useIsNotBackground } from "@/hooks/useIsNotBackground"
import { useRecapOffer } from "@/lofi/useRecapOffer" // LOFI-FORK
import { useAppDispatch, useAppSelector } from "@/store/appState"
import { useGetBookQuery } from "@/store/localApi"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

export default function BookScreen() {
  const { uuid, format } = useLocalSearchParams() as {
    uuid: UUID
    format: "readaloud" | "ebook"
  }

  const dispatch = useAppDispatch()

  const { data: book, isSuccess } = useGetBookQuery({ uuid })
  const locator = book?.position?.locator

  const isFocused = useIsFocused()
  const segments = useSegments()
  const isReaderSheetOpen =
    segments.includes("navigation-menu") ||
    segments.includes("speed-menu") ||
    segments.includes("sleep") || // LOFI-FORK
    segments.includes("sounds") || // LOFI-FORK
    segments.includes("reading-settings") ||
    segments.includes("footnote")
  const isNotBackground = useIsNotBackground()

  const isAudioLoading = useAppSelector(
    (state) => state.bookshelf.isAudioLoading,
  )
  const showEpub =
    !!book &&
    !!locator &&
    (isFocused || isReaderSheetOpen) &&
    isNotBackground &&
    !isAudioLoading
  useRecapOffer(book, format, "text", showEpub) // LOFI-FORK

  // LOFI-FORK: a book that would not open is put away again (lofi/bookOpenFailure.ts)
  const [asked, setAsked] = useState(false)
  const isPutAway =
    useAppSelector((state) => state.bookshelf.currentlyPlayingBookUuid) === null

  useEffect(() => {
    dispatch(bookshelfSlice.actions.bookOpened({ bookUuid: uuid, format }))
    setAsked(true) // LOFI-FORK
  }, [dispatch, format, uuid])

  useEffect(() => {
    dispatch(
      bookshelfSlice.actions.playbackSpeedContextChanged({
        context: format === "readaloud" && showEpub ? "reading" : "listening",
      }),
    )

    return () => {
      dispatch(
        bookshelfSlice.actions.playbackSpeedContextChanged({
          context: "listening",
        }),
      )
    }
  }, [dispatch, format, showEpub])

  // LOFI-FORK: the strip of an iPhone Duo holds the buttons, open and closed. The page has the
  // paper of the reading theme from its first frame on, and a way back also without a book.
  return (
    <ReaderTheme>
      <StatusBar verticalBarBehaviorIOS="automatic" />
      {!showEpub || !book || !locator ? (
        <ReaderWaiting
          problem={
            isSuccess && !book
              ? "missing"
              : asked && isPutAway
                ? "broken"
                : null
          }
        />
      ) : (
        <Epub key={book.uuid} format={format} book={book} locator={locator} />
      )}
    </ReaderTheme>
  )
}
