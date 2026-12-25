import { skipToken } from "@reduxjs/toolkit/query"
import deepmerge from "deepmerge"
import { Highlighter } from "lucide-react-native"
import { useMemo } from "react"
import { ScrollView } from "react-native-gesture-handler"

import { highlightTints, highlightUnderlines } from "@/colors"
import { SheetRow } from "@/apple-look/reader/SheetRow"
import { useReaderFormSheetScrollPaddingBottom } from "@/components/toolbarItems/readerFormSheetLayout"
import { Text } from "@/components/ui/text"
import { useColorTheme } from "@/hooks/useColorTheme"
import { getHrefChapterTitle } from "@/links"
import { chapterPage } from "@/lofi/chapterPage"
import { EmptyState } from "@/podcasts/EmptyState"
import { bookmarkPressed } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  useGetBookHighlightsQuery,
  useGetBookPositionsQuery,
  useGetBookPreferencesQuery,
  useGetBookQuery,
  useGetGlobalPreferencesQuery,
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
  const { dark } = useColorTheme()
  const { data: highlights } = useGetBookHighlightsQuery(
    bookUuid ? { bookUuid } : skipToken,
  )
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )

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

  const { data: bookPreferences } = useGetBookPreferencesQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )

  const { data: globalPreferences } = useGetGlobalPreferencesQuery()

  const preferences = useMemo(
    () =>
      bookPreferences
        ? globalPreferences && deepmerge(globalPreferences, bookPreferences)
        : globalPreferences,
    [globalPreferences, bookPreferences],
  )

  if (!highlights || !bookUuid) return null

  if (!highlights.length) {
    return (
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom }}>
        <EmptyState
          icon={Highlighter}
          title="No Highlights"
          body="Press and hold the text to select it, then pick a colour."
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
      {highlights.map((highlight, index) => (
        <SheetRow
          key={highlight.uuid}
          title={highlightTitles[index]}
          line={highlightPages[index] ? `Page ${highlightPages[index]}` : null}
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
        >
          {highlight.locator.text?.highlight && (
            <Text
              variant="second"
              className="mt-1 underline decoration-solid"
              style={{
                fontFamily: preferences?.typography?.fontFamily,
                backgroundColor:
                  highlightTints[dark ? "dark" : "light"][highlight.color],
                textDecorationColor:
                  highlightUnderlines[dark ? "dark" : "light"][highlight.color],
              }}
            >
              {highlight.locator.text.highlight}
            </Text>
          )}
        </SheetRow>
      ))}
    </ScrollView>
  )
}
