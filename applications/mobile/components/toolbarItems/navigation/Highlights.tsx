import { skipToken } from "@reduxjs/toolkit/query"
import { Highlighter } from "lucide-react-native"
import { useMemo } from "react"
import { ScrollView } from "react-native-gesture-handler"

import { SheetRow } from "@/apple-look/reader/SheetRow"
import { highlightTint } from "@/apple-look/reader/markColors"
import { SwipeAway } from "@/apple-look/settings/SwipeAway"
import { useReaderFormSheetScrollPaddingBottom } from "@/components/toolbarItems/readerFormSheetLayout"
import { useColorTheme } from "@/hooks/useColorTheme"
import { getHrefChapterTitle } from "@/links"
import { chapterPage } from "@/lofi/chapterPage"
import { EmptyState } from "@/podcasts/EmptyState"
import { bookmarkPressed } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  useDeleteHighlightMutation,
  useGetBookHighlightsQuery,
  useGetBookPositionsQuery,
  useGetBookQuery,
} from "@/store/localApi"
import { getCurrentlyPlayingFormat } from "@/store/selectors/bookshelfSelectors"
import { type UUID } from "@/uuid"

interface Props {
  bookUuid?: UUID | undefined
  format?: "readaloud" | "ebook" | "audiobook" | undefined
  onClose?: () => void
}

export function Highlights({
  bookUuid: bookUuidProp,
  format: formatProp,
  onClose,
}: Props) {
  const selectedFormat = useAppSelector(getCurrentlyPlayingFormat)
  const bookUuid = bookUuidProp
  const format = formatProp ?? selectedFormat
  const paddingBottom = useReaderFormSheetScrollPaddingBottom()
  const dispatch = useAppDispatch()
  const page = useColorTheme()
  const { data: highlights } = useGetBookHighlightsQuery(
    bookUuid ? { bookUuid } : skipToken,
  )
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  const [deleteHighlight] = useDeleteHighlightMutation()

  const toc =
    format === "readaloud"
      ? book?.readaloud?.epubManifest?.toc
      : format === "ebook"
        ? book?.ebook?.manifest?.toc
        : undefined

  const highlightTitles = useMemo(() => {
    return (
      highlights?.map((highlight) => {
        return (
          (toc ? getHrefChapterTitle(highlight.locator.href, toc) : null) ??
          highlight.locator.title ??
          "Untitled chapter"
        )
      }) ?? []
    )
  }, [highlights, toc])

  const { data: positions } = useGetBookPositionsQuery(
    bookUuid && (format === "readaloud" || format === "ebook")
      ? { bookUuid, format }
      : skipToken,
  )

  const highlightPages = useMemo(() => {
    if (!positions) return []

    return (
      highlights?.map((highlight) => {
        const chapterPositions = positions.filter(
          (position) => position.href === highlight.locator.href,
        )
        return chapterPage(
          chapterPositions,
          highlight.locator.locations?.progression ?? 0,
        )
      }) ?? []
    )
  }, [highlights, positions])

  if (!highlights || !bookUuid) return null

  if (!highlights.length) {
    return (
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1, paddingBottom }}
      >
        <EmptyState
          icon={Highlighter}
          title="No Highlights"
          body="Press and hold the text to select it, then pick a color."
        />
      </ScrollView>
    )
  }

  return (
    <ScrollView
      className="flex-1"
      contentContainerClassName="pt-1"
      contentContainerStyle={{ paddingBottom }}
    >
      {highlights.map((highlight, index) => {
        const chapter = highlightTitles[index]
        const words = highlight.locator.text?.highlight?.trim()
        const place = highlightPages[index]
          ? `Page ${highlightPages[index]}`
          : null
        const remove = () => void deleteHighlight({ uuid: highlight.uuid })
        return (
          <SwipeAway
            key={highlight.uuid}
            label="Delete highlight"
            ground="bg-sheet"
            onDelete={remove}
          >
            <SheetRow
              // A highlight of a picture has no words.
              title={words || chapter}
              lines={4}
              line={
                words ? [chapter, place].filter(Boolean).join(" · ") : place
              }
              mark={highlightTint(highlight.color, page)}
              onRemove={remove}
              onPress={() => {
                dispatch(
                  bookmarkPressed({
                    bookUuid,
                    locator: highlight.locator,
                    timestamp: Date.now(),
                    currentLocator: book?.position?.locator,
                  }),
                )
                onClose?.()
              }}
            />
          </SwipeAway>
        )
      })}
    </ScrollView>
  )
}
