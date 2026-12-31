import {
  useLocalSearchParams,
  useRootNavigationState, // LOFI-FORK
  useRoute, // LOFI-FORK
} from "expo-router"
import { StatusBar } from "expo-status-bar"
import { useEffect, useState } from "react"

import { ReaderTheme } from "@/apple-look/ReaderTheme" // LOFI-FORK
import { ReaderWaiting } from "@/apple-look/reader/ReaderWaiting" // LOFI-FORK
import { readerBehind } from "@/apple-look/reader/pagesOver" // LOFI-FORK
import { usePageStays } from "@/apple-look/reader/usePageStays" // LOFI-FORK
import { Epub } from "@/components/Epub"
import { useIsNotBackground } from "@/hooks/useIsNotBackground"
import { useReaderPage } from "@/lofi/readerPage" // LOFI-FORK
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

  // LOFI-FORK: behind its sheets and the player the page stays, and is not made anew after them
  const { drawn, closes, ...behind } = readerBehind(
    useRootNavigationState(),
    useRoute().key,
  )
  const isNotBackground = useIsNotBackground()
  // LOFI-FORK: a quiet page stays while the app is away, but it has no say then
  const stays = usePageStays(isNotBackground)
  const covered = behind.covered || !isNotBackground

  const isAudioLoading = useAppSelector(
    (state) => state.bookshelf.isAudioLoading,
  )
  // LOFI-FORK: a book that would not open is put away again (lofi/bookOpenFailure.ts)
  useReaderPage()
  const [asked, setAsked] = useState(false)
  const isPutAway =
    useAppSelector((state) => state.bookshelf.currentlyPlayingBookUuid) ===
      null && asked

  const showEpub =
    !!book &&
    !!locator &&
    !isPutAway && // LOFI-FORK
    drawn && // LOFI-FORK
    stays && // LOFI-FORK
    !isAudioLoading
  useRecapOffer(book, format, "text", showEpub && !covered) // LOFI-FORK
  // LOFI-FORK: the page is made anew when the app comes back, and stays as locked as it was
  const [locked, setLocked] = useState(false)

  useEffect(() => {
    dispatch(bookshelfSlice.actions.bookOpened({ bookUuid: uuid, format }))
    setAsked(true) // LOFI-FORK
  }, [dispatch, format, uuid])

  const readsAlong = format === "readaloud" && showEpub && !covered // LOFI-FORK
  useEffect(() => {
    dispatch(
      bookshelfSlice.actions.playbackSpeedContextChanged({
        context: readsAlong ? "reading" : "listening",
      }),
    )

    return () => {
      dispatch(
        bookshelfSlice.actions.playbackSpeedContextChanged({
          context: "listening",
        }),
      )
    }
  }, [dispatch, readsAlong])

  // LOFI-FORK: the strip of an iPhone Duo holds the buttons, open and closed. The page has the
  // paper of the reading theme from its first frame on, and a way back also without a book.
  return (
    <ReaderTheme>
      <StatusBar verticalBarBehaviorIOS="automatic" />
      {!showEpub || !book || !locator ? (
        <ReaderWaiting
          uuid={uuid}
          problem={isSuccess && !book ? "missing" : isPutAway ? "broken" : null}
        />
      ) : (
        <Epub
          key={book.uuid}
          format={format}
          book={book}
          locator={locator}
          covered={covered} // LOFI-FORK
          sheetCloses={closes} // LOFI-FORK
          locked={locked} // LOFI-FORK
          onLocked={setLocked} // LOFI-FORK
        />
      )}
    </ReaderTheme>
  )
}
