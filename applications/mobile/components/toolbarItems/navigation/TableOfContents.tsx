import { skipToken } from "@reduxjs/toolkit/query"
import { type Ref, useRef } from "react"
import { type ScrollViewInstance, View, type ViewInstance } from "react-native"
import { ScrollView } from "react-native-gesture-handler"

import { SheetRow } from "@/apple-look/reader/SheetRow"
import { chapterTimes } from "@/apple-look/reader/chapterTimes"
import { useReaderFormSheetScrollPaddingBottom } from "@/components/toolbarItems/readerFormSheetLayout"
import { type BookWithRelations } from "@/database/books"
import { describeError } from "@/describeError"
import { isSameChapter } from "@/links"
import { contentsPlace } from "@/lofi/bookPlace"
import { logger } from "@/logger"
import {
  type ReadiumLink,
  type ReadiumLocator,
} from "@/modules/readium/src/Readium.types"
import { navItemPressed } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import { useGetBookQuery } from "@/store/localApi"
import { getCurrentlyPlayingFormat } from "@/store/selectors/bookshelfSelectors"
import { type UUID } from "@/uuid"

function searchToc(
  toc: ReadiumLink[] | null | undefined,
  predicate: (link: ReadiumLink) => boolean,
): ReadiumLink | null {
  if (!toc) return null
  for (const link of toc) {
    if (predicate(link)) return link
    const descendent = searchToc(link.children, predicate)
    if (descendent) return descendent
  }
  return null
}

interface Props {
  bookUuid?: UUID | undefined
  format?: "readaloud" | "ebook" | "audiobook" | undefined
  onClose?: () => void
}

export function TableOfContents({
  bookUuid: bookUuidProp,
  format: formatProp,
  onClose,
}: Props) {
  const ref = useRef<null | ScrollViewInstance>(null)
  const currentItemRef = useRef<null | ViewInstance>(null)
  const openingRef = useRef(false)

  const selectedFormat = useAppSelector(getCurrentlyPlayingFormat)
  const bookUuid = bookUuidProp
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  const format = formatProp ?? selectedFormat

  const toc =
    format &&
    (format === "readaloud"
      ? book?.readaloud?.epubManifest?.toc
      : book?.[format]?.manifest?.toc)

  const locator = book?.position?.locator

  const currentTocLink =
    locator && searchToc(toc, (link) => isSameChapter(link.href, locator.href))

  const paddingBottom = useReaderFormSheetScrollPaddingBottom()
  if (!toc || !book || !format) return

  const times = chapterTimes(
    toc,
    format === "readaloud" ? book.readaloud?.audioManifest : null,
  )

  // This can take a moment, and a second tap would close the book with the sheet.
  const findPlace = async (link: ReadiumLink) => {
    if (openingRef.current) return null
    openingRef.current = true
    const place = await contentsPlace(book, format, link).catch(
      (error: unknown) => {
        logger.error(`A chapter was not found: ${describeError(error)}`)
        return null
      },
    )
    // With a place the sheet closes.
    if (!place) openingRef.current = false
    return place
  }

  return (
    <ScrollView
      ref={ref}
      className="flex-1"
      contentContainerClassName="pt-1"
      contentContainerStyle={{ paddingBottom }}
      onLayout={() => {
        if (!ref.current) return
        currentItemRef.current?.measureLayout(
          ref.current,
          (_x, y, _width, height) => {
            // Two whole rows stay above it: half a row looks cut off.
            ref.current?.scrollTo({
              y: Math.max(0, y - 2 * height),
              animated: false,
            })
          },
        )
      }}
    >
      {toc.map((link) => (
        <TableOfContentsLink
          key={link.href}
          book={book}
          findPlace={findPlace}
          link={link}
          times={times}
          currentTocLink={currentTocLink}
          ref={currentItemRef}
          onPress={onClose}
        />
      ))}
    </ScrollView>
  )
}

function TableOfContentsLink({
  book,
  findPlace,
  link,
  times,
  currentTocLink,
  depth = 0,
  ref,
  onPress,
}: {
  book: BookWithRelations
  findPlace: (link: ReadiumLink) => Promise<ReadiumLocator | null>
  link: ReadiumLink
  times: Map<ReadiumLink, string>
  currentTocLink: { href: string; title?: string } | null | undefined
  depth?: number
  ref?: Ref<ViewInstance> | undefined
  onPress?: (() => void) | undefined
}) {
  const dispatch = useAppDispatch()
  const isCurrent = link === currentTocLink

  return (
    <>
      {/* Without the chapters inside this one: the list measures the row. */}
      <View collapsable={false} ref={isCurrent ? ref : undefined}>
        <SheetRow
          title={link.title}
          time={times.get(link)}
          current={isCurrent}
          depth={depth}
          onPress={async () => {
            const locator = await findPlace(link)
            if (!locator) return

            dispatch(
              navItemPressed({
                bookUuid: book.uuid,
                locator,
                timestamp: Date.now(),
                currentLocator: book.position?.locator,
              }),
            )

            onPress?.()
          }}
        />
      </View>
      {link.children?.map((child) => (
        <TableOfContentsLink
          key={child.href}
          book={book}
          findPlace={findPlace}
          link={child}
          times={times}
          currentTocLink={currentTocLink}
          depth={depth + 1}
          ref={ref}
          onPress={onPress}
        />
      ))}
    </>
  )
}
