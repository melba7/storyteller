// LOFI-FORK: the reader's "…" menu (see docs/POLISH-DESIGN.md, FORK.md).
import { Ellipsis } from "lucide-react-native"
import { type ViewStyle } from "react-native"

import { TapMenu } from "@/apple-look/TapMenu"
import { speedWord } from "@/apple-look/player/speedSteps"
import { type BookWithRelations } from "@/database/books"
import { openSleep, useBookSleep } from "@/lofi/useBookSleep"
import { type useBookSounds } from "@/lofi/useBookSounds"
import { openBookSpeed, useBookSpeed } from "@/lofi/useBookSpeed"
import { nextFragmentPressed, previousFragmentPressed } from "@/store/actions"
import { useAppDispatch } from "@/store/appState"
import {
  useGetBookPreferencesQuery,
  useUpdateBookPreferenceMutation,
} from "@/store/localApi"

import { BarButton } from "./BarButton"
import { moreEntries, toldBy } from "./moreMenu"
import { type OpenBook, goToBook, openAsk, openContents } from "./readerLinks"

/** Everything that is not in the bar itself. */
export function ReaderMore({
  book,
  format,
  scrolls,
  sentences,
  sounds,
  onScrolls,
  ask,
  style,
}: {
  book: BookWithRelations
  format: OpenBook["format"]
  scrolls: boolean
  /** Whether the menu has the buttons for one sentence back and on. */
  sentences: boolean
  sounds: ReturnType<typeof useBookSounds>
  onScrolls: (scrolls: boolean) => void
  /** Whether the menu has "Ask anything": the bar has no room for its button. */
  ask: boolean
  style: ViewStyle
}) {
  const open: OpenBook = { uuid: book.uuid, format }
  const dispatch = useAppDispatch()
  const { speeds } = useBookSpeed(book.uuid)
  const sleep = useBookSleep()
  const { data: preferences } = useGetBookPreferencesQuery({ uuid: book.uuid })
  const [updateBookPreference] = useUpdateBookPreferenceMutation()

  const entries = moreEntries({
    voice: format === "readaloud",
    sentences,
    speed: speedWord(speeds.reading),
    sleep: sleep.on,
    sounds: sounds.offered ? sounds.on : null,
    scrolls,
    told: preferences?.detailView ?? { mode: "text", scope: "chapter" },
    ask,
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
    if (id === "back") dispatch(previousFragmentPressed())
    else if (id === "on") dispatch(nextFragmentPressed())
    else if (id === "speed") openBookSpeed(book.uuid)
    else if (id === "sleep") openSleep()
    else if (id === "sounds") sounds.open()
    else if (id === "pages") onScrolls(false)
    else if (id === "scroll") onScrolls(true)
    else if (id === "ask") openAsk(open)
    else if (id === "search") openContents(open, "search")
    else if (id === "details") goToBook(open)
  }

  return (
    <TapMenu
      label="More"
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
