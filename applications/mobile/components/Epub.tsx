import deepmerge from "deepmerge"
import { useKeepAwake } from "expo-keep-awake"
import { Tabs, useRouter } from "expo-router"
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  DeviceEventEmitter,
  StatusBar,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { HandRest } from "@/apple-look/reader/HandRest"
import { PageSides } from "@/apple-look/reader/PageSides"
import { ReaderBar } from "@/apple-look/reader/ReaderBar"
import { ReaderWaiting } from "@/apple-look/reader/ReaderWaiting"
import { TouchLock } from "@/apple-look/reader/TouchLock"
import { readerMarks } from "@/apple-look/reader/markColors"
import {
  lineForm,
  lineWidth,
  pageWith,
  readerPlace,
} from "@/apple-look/reader/readerPlace"
import { isPictureBook, scrollingPage } from "@/apple-look/reader/scrollingPage"
import {
  type ReaderMenu,
  menuAfterCleared,
  menuForHighlight,
  menuForWords,
} from "@/apple-look/readerMenu"
import { useHalfFolded } from "@/apple-look/useHalfFolded"
import { type Bookmark } from "@/database/bookmarks"
import { type BookWithRelations } from "@/database/books"
import { useColorTheme } from "@/hooks/useColorTheme"
import { useBookSounds } from "@/lofi/useBookSounds"
import { EPUBView, areLocatorsEqual } from "@/modules/readium"
import {
  type EPUBViewRef,
  type ReadiumLocator,
} from "@/modules/readium/src/Readium.types"
import { bookDoubleTapped, bookLocatorChanged } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  useGetBookBookmarksQuery,
  useGetBookHighlightsQuery,
  useGetBookPreferencesQuery,
  useGetGlobalPreferencesQuery,
  useUpdateBookPreferenceMutation,
  useUpdateGlobalPreferenceMutation,
} from "@/store/localApi"
import { getCustomFontUrl } from "@/store/persistence/fonts"
import { getIsPlaying } from "@/store/selectors/bookshelfSelectors"
import { getShouldKeepReaderAwake } from "@/store/selectors/sleepTimerSelectors"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"

import { MiniPlayer } from "./MiniPlayer"
import { SelectionMenu } from "./SelectionMenu"

type Props = {
  book: BookWithRelations
  format: "readaloud" | "ebook"
  locator: ReadiumLocator
  /** The player lies over the page and has the say. */
  covered?: boolean
  /** A sheet stands in front of the page without dimming it: a tap on the page only closes it. */
  sheetCloses?: boolean
  /** Only the lock answers a touch (apple-look/reader/TouchLock.tsx). */
  locked: boolean
  onLocked: (locked: boolean) => void
}

const forwardNavKeyCodes = [93, 117]
const backwardNavKeyCodes = [92]

function EpubKeepAwake() {
  useKeepAwake()
  return null
}

export function Epub({
  book,
  format,
  locator,
  covered = false,
  sheetCloses = false,
  locked,
  onLocked,
}: Props) {
  const shouldKeepAwake = useAppSelector(getShouldKeepReaderAwake)

  const { foreground, background } = useColorTheme()
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const place = readerPlace(
    { width, height },
    insets,
    useVerticalBarEdgeIOS(),
    useHalfFolded(),
  )
  // The sounds follow the pages, but not while the player lies over them.
  const sounds = useBookSounds(covered ? "audio" : "text")
  const [activeBookmarks, setActiveBookmarks] = useState<Bookmark[]>([])

  const {
    data: bookPreferences,
    isLoading: isLoadingBookPreferences,
    isUninitialized: isBookPreferencesUnitialized,
  } = useGetBookPreferencesQuery({ uuid: book.uuid })

  const {
    data: globalPreferences,
    isLoading: isLoadingGlobalPreferences,
    isUninitialized: isGlobalPreferencesUninitialized,
  } = useGetGlobalPreferencesQuery()

  const [updateGlobalPreference] = useUpdateGlobalPreferenceMutation()
  const [updateBookPreference] = useUpdateBookPreferenceMutation()

  const isLoadingPreferences =
    isLoadingBookPreferences || isLoadingGlobalPreferences
  const isPreferencesUninitialized =
    isBookPreferencesUnitialized || isGlobalPreferencesUninitialized

  const preferences = useMemo(
    () =>
      bookPreferences
        ? globalPreferences && deepmerge(globalPreferences, bookPreferences)
        : globalPreferences,
    [globalPreferences, bookPreferences],
  )
  const hideStatusbar = preferences?.hideStatusbar

  const { data: highlights } = useGetBookHighlightsQuery({
    bookUuid: book.uuid,
  })

  const { data: bookmarks } = useGetBookBookmarksQuery({
    bookUuid: book.uuid,
  })

  const customFonts = preferences?.customFonts
  const spokenColor = preferences?.readaloudColor
  const marks = useMemo(
    () => readerMarks(spokenColor, { foreground, background }),
    [spokenColor, foreground, background],
  )

  const [menu, setMenu] = useState<ReaderMenu | null>(null)

  // When an iPhone Duo opens, a phone turns or another chapter comes up, the words move away from
  // under the menu. It closes, as iOS's own menu does; the words stay selected.
  const chapter = locator.href
  useEffect(() => {
    setMenu(null)
  }, [width, height, chapter])

  const dispatch = useAppDispatch()

  useEffect(() => {
    if (!hideStatusbar?.enabled || covered) return

    StatusBar.setHidden(!preferences?.showReaderUi)

    return () => {
      StatusBar.setHidden(false)
    }
  }, [covered, hideStatusbar?.enabled, preferences?.showReaderUi])

  const epubViewRef = useRef<EPUBViewRef | null>(null)

  const isPlaying = useAppSelector(getIsPlaying)

  const floatingToolbar = preferences?.floatingToolbar

  const showingFootnote = useAppSelector(
    (state) => state.bookshelf.footnoteContent !== null,
  )

  const router = useRouter()

  useEffect(() => {
    const listener = DeviceEventEmitter.addListener(
      "storyteller:keydown",
      (event) => {
        if (forwardNavKeyCodes.includes(event.keyCode)) {
          epubViewRef.current?.goForward()
        } else if (backwardNavKeyCodes.includes(event.keyCode)) {
          epubViewRef.current?.goBackward()
        }
      },
    )

    return () => listener.remove()
  }, [])

  if (isLoadingPreferences || isPreferencesUninitialized) {
    return (
      <>
        {shouldKeepAwake && <EpubKeepAwake />}
        <ReaderWaiting uuid={book.uuid} />
      </>
    )
  }

  const hidden = !preferences?.showReaderUi
  // The bars go away while locked, but the page keeps its size: the lock moves no line.
  const barsHidden = hidden || locked
  const scrolls = preferences?.layout.scroll ?? false
  // With the menu of chosen words open, a touch beside the page closes it, as one anywhere else
  // outside a menu does, and turns no page. The words are let go of as well.
  const turnUnlessMenu = (turn: () => void) => {
    if (!menu) return turn()
    setMenu(null)
    void epubViewRef.current?.clearSelection()
  }
  const manifest =
    format === "readaloud" ? book.readaloud?.epubManifest : book.ebook?.manifest
  // The setting does nothing for a book of pictures: its pages are turned all the same.
  const isScrolled = scrolls && !isPictureBook(manifest)
  const room = isScrolled ? scrollingPage(place) : place.page
  // With this setting the bars lie over the page, which then has the whole window.
  const bars = floatingToolbar ? "over" : hidden ? "away" : "shown"
  const page = pageWith(bars, { ...place, page: room }, insets)

  return (
    <View className="bg-background flex-1">
      {shouldKeepAwake && <EpubKeepAwake />}
      <Tabs.Screen options={{ tabBarStyle: { display: "none" } }} />
      <View
        className="flex-1"
        style={{
          backgroundColor: background,
          paddingLeft: page.left,
          paddingRight: page.right,
          paddingTop: page.top,
          paddingBottom: page.bottom,
        }}
      >
        <EPUBView
          ref={epubViewRef}
          style={{ flex: 1 }}
          bookUuid={book.uuid}
          locator={locator}
          highlights={highlights ?? []}
          bookmarks={bookmarks?.map((bookmark) => bookmark.locator) ?? []}
          fontScale={preferences?.typography?.scale}
          lineHeight={preferences?.typography?.lineHeight}
          textAlign={preferences?.typography?.alignment}
          fontFamily={preferences?.typography?.fontFamily}
          marginLeft={preferences?.layout.marginLeft}
          marginRight={preferences?.layout.marginRight}
          readaloudColor={spokenColor}
          marks={marks}
          readaloudDecoratorStyle={preferences?.readaloudDecoratorStyle}
          scrollMode={scrolls}
          colorTheme={{ foreground, background }}
          customFonts={customFonts?.map((font) => ({
            ...font,
            uri: getCustomFontUrl(font.filename),
          }))}
          onHighlightTap={(event) => {
            const { x, y, decoration } = event.nativeEvent
            setMenu(menuForHighlight({ x, y, id: decoration }, locator))
          }}
          onBookmarksActivate={(event) => {
            const activeLocators = event.nativeEvent.activeBookmarks
            setActiveBookmarks(
              bookmarks?.filter((bookmark) =>
                activeLocators.some(
                  (locator) =>
                    areLocatorsEqual(bookmark.locator, locator) &&
                    bookmark.locator.locations?.fragments?.[0] ===
                      locator.locations?.fragments?.[0],
                ),
              ) ?? [],
            )
          }}
          onLocatorChange={(event) => {
            if (isPlaying || covered) {
              return
            }

            dispatch(
              bookLocatorChanged({
                bookUuid: book.uuid,
                locator: event.nativeEvent,
                timestamp: Date.now(),
              }),
            )
          }}
          onMiddleTouch={() => {
            updateGlobalPreference({
              name: "showReaderUi",
              value: !preferences?.showReaderUi,
            })
          }}
          onDoubleTouch={(event) => {
            dispatch(
              bookDoubleTapped({
                bookUuid: book.uuid,
                locator: event.nativeEvent,
                timestamp: Date.now(),
              }),
            )
          }}
          onSelection={(event) => {
            if ("cleared" in event.nativeEvent) {
              setMenu(menuAfterCleared)
            } else {
              setMenu(menuForWords(event.nativeEvent))
            }
          }}
          onShowFootnote={(event) => {
            dispatch(
              bookshelfSlice.actions.footnoteOpened({
                content: event.nativeEvent.content,
              }),
            )
          }}
          isPlaying={isPlaying}
        />
        {isScrolled ? null : (
          <PageSides
            left={page.left}
            right={page.right}
            onBack={() => {
              turnUnlessMenu(() => epubViewRef.current?.goBackward())
            }}
            onNext={() => {
              turnUnlessMenu(() => epubViewRef.current?.goForward())
            }}
          />
        )}
      </View>
      {place.hand > 0 ? (
        <HandRest
          height={place.hand}
          onRest={() => {
            if (hidden) return
            updateGlobalPreference({ name: "showReaderUi", value: false })
          }}
        />
      ) : null}
      <ReaderBar
        book={book}
        format={format}
        bar={place.bar}
        hidden={barsHidden}
        activeBookmarks={activeBookmarks}
        scrolls={scrolls}
        sentences={lineForm(lineWidth({ width }, place.line)) === "short"}
        sounds={sounds}
        onScrolls={(scroll) => {
          if (!preferences || scroll === scrolls) return
          void updateBookPreference({
            bookUuid: book.uuid,
            name: "layout",
            value: { ...preferences.layout, scroll },
          })
        }}
      />
      <MiniPlayer
        book={book}
        format={format}
        hidden={barsHidden}
        place={place}
      />
      {menu && (
        <SelectionMenu
          bookUuid={book.uuid}
          x={menu.x + page.left + (preferences?.layout.marginLeft ?? 0)}
          y={menu.y + page.top}
          locator={menu.locator}
          existingHighlight={menu.highlight}
          place={place}
          onClose={() => {
            setMenu(null)
          }}
        />
      )}
      {(showingFootnote || sheetCloses) && (
        <TouchableOpacity
          className="absolute inset-0"
          accessibilityLabel="Close"
          onPress={() => {
            router.dismiss()
          }}
        />
      )}
      <TouchLock
        bar={place.bar}
        locked={locked}
        onLocked={(lock) => {
          if (lock && menu) {
            setMenu(null)
            void epubViewRef.current?.clearSelection()
          }
          onLocked(lock)
        }}
      />
    </View>
  )
}
