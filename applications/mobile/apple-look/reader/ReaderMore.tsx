// LOFI-FORK: the reader's "…" menu (see docs/POLISH-DESIGN.md, FORK.md).
import { useSegments } from "expo-router"
import { Ellipsis } from "lucide-react-native"
import { useEffect, useState } from "react"
import { type ViewStyle } from "react-native"

import { type BookWithRelations } from "@/database/books"
import { type useBookSounds } from "@/lofi/useBookSounds"
import { nextFragmentPressed, previousFragmentPressed } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  useGetBookPreferencesQuery,
  useUpdateBookPreferenceMutation,
} from "@/store/localApi"
import { getPlaybackRate } from "@/store/selectors/bookshelfSelectors"
import { getSleepTimer } from "@/store/selectors/sleepTimerSelectors"
import { sleepTimerSlice } from "@/store/slices/sleepTimerSlice"

import { TapMenu } from "../TapMenu"
import { speedText } from "../bookPlayerChips"
import { bookSleepChoices } from "../sleepChoices"

import { BarButton } from "./BarButton"
import { moreEntries, toldBy } from "./moreMenu"
import {
  type OpenBook,
  openBookDetails,
  openContents,
  openSpeed,
} from "./readerLinks"

/** "12 min left" while the sleep timer runs, counted anew twice a minute. */
function useSleepLeft(): string | null {
  const until = useAppSelector(getSleepTimer)?.getTime() ?? null
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (until === null) return
    const count = () => setNow(Date.now())
    count()
    const timer = setInterval(count, 30_000)
    return () => clearInterval(timer)
  }, [until])
  if (until === null || until <= now) return null
  return `${Math.ceil((until - now) / 60_000)} min left`
}

/** Everything that is not in the bar itself. */
export function ReaderMore({
  book,
  format,
  scrolls,
  sentences,
  sounds,
  onScrolls,
  style,
}: {
  book: BookWithRelations
  format: OpenBook["format"]
  scrolls: boolean
  /** Whether the menu has the buttons for one sentence back and on. */
  sentences: boolean
  sounds: ReturnType<typeof useBookSounds>
  onScrolls: (scrolls: boolean) => void
  style: ViewStyle
}) {
  const open: OpenBook = { uuid: book.uuid, format }
  const segments = useSegments()
  const dispatch = useAppDispatch()
  const rate = useAppSelector(getPlaybackRate)
  const sleep = useSleepLeft()
  const { data: preferences } = useGetBookPreferencesQuery({ uuid: book.uuid })
  const [updateBookPreference] = useUpdateBookPreferenceMutation()
  const sleepChoices = bookSleepChoices(__DEV__)

  const entries = moreEntries({
    voice: format === "readaloud",
    sentences,
    speed: speedText(rate),
    sleep,
    sleepChoices,
    sounds: sounds.offered ? sounds.on : null,
    scrolls,
    told: preferences?.detailView ?? { mode: "text", scope: "chapter" },
  })

  const onSelect = (id: string) => {
    const told = toldBy(id)
    if (told) {
      void updateBookPreference({
        bookUuid: book.uuid,
        name: "detailView",
        value: told,
      })
      return
    }
    const choice = sleepChoices.find((one) => id === `sleep ${one.id}`)
    if (choice) {
      dispatch(
        choice.ms === undefined
          ? sleepTimerSlice.actions.cancelled()
          : sleepTimerSlice.actions.started({
              deadline: Date.now() + choice.ms,
              duration: choice.ms,
            }),
      )
      return
    }
    if (id === "back") dispatch(previousFragmentPressed())
    else if (id === "on") dispatch(nextFragmentPressed())
    else if (id === "speed") openSpeed(open)
    else if (id === "sounds") sounds.open()
    else if (id === "pages") onScrolls(false)
    else if (id === "scroll") onScrolls(true)
    else if (id === "search") openContents(open, "search")
    else if (id === "details") openBookDetails(segments, open)
  }

  return (
    <TapMenu
      trigger={
        <BarButton
          symbol={{ name: "ellipsis", fallback: Ellipsis }}
          label="More"
          style={style}
        />
      }
      entries={entries}
      onSelect={onSelect}
      testID="reader-more"
    />
  )
}
