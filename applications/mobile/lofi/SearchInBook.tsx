// LOFI-FORK: finding words in a book from its contents sheet (see FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { Search } from "lucide-react-native"
import { useDeferredValue, useEffect, useRef, useState } from "react"
import { View } from "react-native"
import { FlatList } from "react-native-gesture-handler"
import { useKeyboardState } from "react-native-keyboard-controller"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useReaderFormSheetScrollPaddingBottom } from "@/components/toolbarItems/readerFormSheetLayout"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Input } from "@/components/ui/input"
import { Text } from "@/components/ui/text"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { bookmarkPressed } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  localApi,
  useGetBookPositionsQuery,
  useGetBookPreferencesQuery,
  useGetBookQuery,
  useGetGlobalPreferencesQuery,
} from "@/store/localApi"
import { getReturnToPosition } from "@/store/selectors/bookshelfSelectors"
import { type UUID } from "@/uuid"

import {
  type Found,
  type SearchChapter,
  chapterTitles,
  findInBook,
  foundLocator,
  foundParts,
  isLater,
  placeInBook,
  readSoFar,
  spokenClips,
  stillAt,
} from "./bookSearch"
import { readBookText } from "./readBookText"

/** The most places shown. A listener with more of them types another word. */
const LIMIT = 300

/** The last search, so the next result is one tap away when the first was not the right one. */
let last: { bookUuid: UUID | undefined; query: string; later: boolean } = {
  bookUuid: undefined,
  query: "",
  later: false,
}
/** The find that was opened last, and the place that the way back leads to from there. */
let opened: { found: Found; from: ReadiumLocator | undefined } | null = null

export function SearchInBook({
  bookUuid,
  format,
  strip,
  onClose,
}: {
  bookUuid: UUID | undefined
  format: "readaloud" | "ebook"
  /** How much of the page's right side is a closed iPhone Duo's strip, where the clock stands. */
  strip: number
  onClose: () => void
}) {
  const dispatch = useAppDispatch()
  // The keyboard pushes the sheet up, and the field is beside the clock then.
  const pushedUp = useKeyboardState((state) => state.isVisible)
  const paddingBottom = useReaderFormSheetScrollPaddingBottom()
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  const { data: positions } = useGetBookPositionsQuery(
    bookUuid ? { bookUuid, format } : skipToken,
  )
  const { data: all } = useGetGlobalPreferencesQuery()
  const { data: own } = useGetBookPreferencesQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  const scale = own?.typography?.scale ?? all?.typography.scale
  const manifest =
    format === "readaloud"
      ? book?.readaloud?.epubManifest
      : book?.ebook?.manifest
  const pages = manifest?.readingOrder

  const [chapters, setChapters] = useState<SearchChapter[] | null>(null)
  const [query, setQuery] = useState(
    last.bookUuid === bookUuid ? last.query : "",
  )
  const [later, setLater] = useState(last.bookUuid === bookUuid && last.later)
  const typed = useDeferredValue(query)
  const returnTo = useAppSelector((state) =>
    bookUuid ? getReturnToPosition(state, bookUuid) : null,
  )
  const opening = useRef(false)
  // Contents or a bookmark may have led somewhere else since, with another way back.
  const [tried] = useState(opened)
  const find = returnTo && returnTo.locator === tried?.from ? tried.found : null

  useEffect(() => {
    if (!bookUuid || !pages) return
    let gone = false
    void readBookText(bookUuid, format, pages).then((read) => {
      if (!gone) setChapters(read)
    })
    return () => {
      gone = true
    }
  }, [bookUuid, format, pages])

  useEffect(() => {
    last = { bookUuid, query, later }
  }, [bookUuid, query, later])

  if (!bookUuid || !book) return null

  const found = chapters ? findInBook(chapters, typed, LIMIT) : []
  const place = placeInBook(chapters ?? [], book.position?.locator, scale)
  const read = readSoFar(
    find,
    place,
    returnTo && placeInBook(chapters ?? [], returnTo.locator, scale),
  )
  const before = found.filter((each) => !isLater(each, read))
  const hidden = later ? 0 : found.length - before.length
  const shown = later ? found : before
  const titles = chapterTitles(chapters ?? [], manifest?.toc ?? [])

  async function open(each: Found) {
    // The clips below can take a moment, and a second tap would close the book with the sheet.
    if (opening.current) return
    opening.current = true
    const chapter = chapters![each.chapter]!
    // From one find to the next, "Back to previous position" still leads to where the listener
    // was before the first.
    const from =
      (stillAt(find, place) && returnTo?.locator) || book?.position?.locator
    opened = { found: each, from }
    // A long book has thousands of sentences, so they are read only for the place that is opened.
    const clips =
      format === "readaloud"
        ? await dispatch(
            localApi.endpoints.getBookOverlayClips.initiate(
              { bookUuid: bookUuid! },
              { subscribe: false },
            ),
          )
        : null
    dispatch(
      bookmarkPressed({
        bookUuid: bookUuid!,
        locator: foundLocator(
          chapter,
          each,
          positions ?? [],
          spokenClips(clips?.data, chapter.href),
        ),
        timestamp: Date.now(),
        currentLocator: from,
      }),
    )
    onClose()
  }

  return (
    <FlatList
      className="flex-1"
      contentContainerStyle={{ paddingBottom }}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      data={shown}
      keyExtractor={(each) => `${each.chapter} ${each.at}`}
      ListHeaderComponent={
        <View
          className="mx-4 my-3 justify-center"
          style={pushedUp && strip > 0 ? { marginRight: strip } : undefined}
        >
          <View className="pointer-events-none absolute left-3 z-10">
            <Icon as={Search} size={18} className="text-muted-foreground" />
          </View>
          <Input
            className="w-auto pl-10"
            accessibilityLabel="Search in this book"
            autoCorrect={false}
            autoFocus={query === ""}
            clearButtonMode="while-editing"
            maxFontSizeMultiplier={2}
            value={query}
            onChangeText={(text) => {
              setQuery(text)
              setLater(false)
            }}
            placeholder="Words you remember"
            returnKeyType="search"
          />
        </View>
      }
      renderItem={({ item, index }) => {
        const title = titles[item.chapter]
        const isFirst = title !== titles[shown[index - 1]?.chapter ?? -1]
        return (
          <View>
            {later && index === before.length && (
              <Text className="text-muted-foreground px-4 pt-5 text-[13px]">
                Later in the book
              </Text>
            )}
            {isFirst && title ? (
              <Text className="px-4 pt-3 pb-1 text-[15px] font-semibold">
                {title}
              </Text>
            ) : null}
            <Button
              variant="ghost"
              className="active:bg-secondary h-auto min-h-11 justify-start rounded-none px-4 py-2.5 sm:h-auto"
              onPress={() => {
                void open(item)
              }}
            >
              <Text className="text-muted-foreground flex-1 text-[15px] font-normal">
                {foundParts(chapters![item.chapter]!, item).map((part, i) =>
                  part.found ? (
                    <Text key={i} className="text-[15px] font-semibold">
                      {part.text}
                    </Text>
                  ) : (
                    part.text
                  ),
                )}
              </Text>
            </Button>
            <View className="bg-border ml-4 h-px" />
          </View>
        )
      }}
      ListFooterComponent={
        <View className="items-center gap-2 px-8 py-6">
          {chapters === null ? (
            // The spinner it replaced told VoiceOver the book was being read.
            <View
              accessible
              accessibilityLabel="Reading the book"
              className="w-full"
            >
              <SkeletonGroup className="w-full gap-2.5">
                {["90%", "100%", "70%", "95%", "60%"].map((line) => (
                  <Skeleton
                    key={line}
                    width={line as `${number}%`}
                    height={14}
                  />
                ))}
              </SkeletonGroup>
            </View>
          ) : (
            <Text className="text-muted-foreground text-center text-[15px]">
              {note({
                pages: chapters.length,
                typed: typed.trim(),
                shown: shown.length,
                hidden,
              })}
            </Text>
          )}
          {hidden > 0 && (
            <Button
              variant="ghost"
              onPress={() => {
                setLater(true)
              }}
            >
              <Text className="text-primary text-[17px]">
                {hidden === 1
                  ? "Show 1 from later in the book"
                  : `Show ${hidden} from later in the book`}
              </Text>
            </Button>
          )}
        </View>
      }
    />
  )
}

/** What the list says under its places, or in their stead. */
function note({
  pages,
  typed,
  shown,
  hidden,
}: {
  pages: number
  typed: string
  shown: number
  hidden: number
}): string {
  if (pages === 0) return "The words of this book can't be read."
  if (typed === "") {
    return "Type a few words and tap the place you were looking for. What comes later in the book stays hidden until you ask for it."
  }
  if (shown + hidden === 0) return "Nothing found. Try fewer words."
  if (shown + hidden >= LIMIT) {
    return `These are the first ${LIMIT} places. Type another word to find fewer.`
  }
  if (shown === 0) return "Nothing up to where you are."
  return ""
}
