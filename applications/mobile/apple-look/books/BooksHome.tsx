// LOFI-FORK: Books' Home (see docs/POLISH-DESIGN.md, FORK.md).
import { StatusBar } from "expo-status-bar"
import { type Ref, useDeferredValue, useMemo, useState } from "react"
import { RefreshControl, View } from "react-native"
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from "react-native-keyboard-controller"
import type Animated from "react-native-reanimated"
import {
  useAnimatedRef,
  useScrollViewOffset,
  useSharedValue,
} from "react-native-reanimated"

import { BooksHomeSkeleton } from "@/apple-look/BooksHomeSkeleton"
import { ContinueCard } from "@/apple-look/ContinueCard"
import { useStandingFold } from "@/apple-look/Halves"
import { PageTitle } from "@/apple-look/PageTitle"
import { Bin } from "@/apple-look/bookcase/Bin"
import { Bookcase } from "@/apple-look/bookcase/Bookcase"
import { BookcaseSearch } from "@/apple-look/bookcase/BookcaseSearch"
import { useHomeMenu } from "@/apple-look/bookcase/HomeMenu"
import { useSavedBookcase } from "@/apple-look/bookcase/bookcaseStore"
import { topOfHome } from "@/apple-look/continueCard"
import { SPACE } from "@/apple-look/look"
import { useKeyboardAhead } from "@/apple-look/useKeyboardAhead"
import { Shelf } from "@/components/Shelf"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { SignInAgainCard } from "@/lofi/SignInAgainCard"
import { EmptyState } from "@/podcasts/EmptyState"
import { InTheRoom, useFreeHeight } from "@/podcasts/ListState"
import { ScreenBar } from "@/podcasts/ScreenBar"

import { BooksUnread, PullProblem } from "./BooksGrid"
import { HomeTop } from "./HomeTop"
import { searchLibrary } from "./bookSearch"
import { type BookShelf, useBooks, useShelves } from "./useBooks"
import { useCardCover } from "./useCardCover"
import { useNoBooks } from "./useNoBooks"
import { useRefreshBooks } from "./useRefreshBooks"

const NO_BOOKS: BookWithRelations[] = []

/**
 * Home shows its books on a bookcase (Mo's ask 2026-12-30). "rows" brings back the rows of covers
 * it had before, one for each status, the downloads, Next Up and each collection.
 */
const HOME_LOOK: "bookcase" | "rows" = "bookcase"

/** So much of what a search found stays in sight between the field and the keyboard. */
const OVER_KEYBOARD = 190

/**
 * The book Mo is in, then the shelves: what is read now and what was read come first. On the open
 * phone what is read now stands beside the card and not on a shelf (`topOfHome`).
 */
export function BooksHome() {
  const { refreshing, refresh, problem } = useRefreshBooks()
  const { books, state } = useBooks()
  // A book that was taken off the phone is not the one to go on with either.
  const { hidden } = useSavedBookcase()
  const here = useMemo(
    () =>
      hidden.length > 0
        ? books.filter(({ uuid }) => !hidden.includes(uuid))
        : books,
    [books, hidden],
  )
  const isOpen = useStandingFold() !== null
  const tile = useCardCover()
  const room = useFreeHeight()
  const noBooks = useNoBooks("the menu above")
  // Until the servers have answered there may be books on their way.
  const waits =
    state === "reading" ||
    (state !== "failed" && books.length === 0 && refreshing)
  // The first shelf is always there, also without a book.
  const [reading, ...others] = useShelves(here) as [BookShelf, ...BookShelf[]]
  const shown = state === "failed" || waits ? NO_BOOKS : here
  const top = topOfHome(shown, reading.books, isOpen && HOME_LOOK === "rows")
  const shelves = [{ ...reading, books: top.shelf }, ...others]
  const scrollRef = useAnimatedRef<Animated.ScrollView>()
  const offset = useScrollViewOffset(scrollRef)
  const contentHeight = useSharedValue(0)
  const viewHeight = useSharedValue(0)
  const [carrying, setCarrying] = useState(false)
  const [overBin, setOverBin] = useState(false)
  // A function's element: the bar keeps only its own kinds of children (Stack.Toolbar.Menu).
  const menu = useHomeMenu(books)
  // Books' only tab: what Library and Search had, finding a book, is this field.
  useKeyboardAhead()
  const [typed, setTyped] = useState("")
  // The letters come at once and the shelves after them, also with many books.
  const term = useDeferredValue(typed)
  const found = useMemo(
    () => (term.trim() ? searchLibrary(books, term).books : books),
    [books, term],
  )
  // The page's first view is what scrolls, so that iOS can shrink the large title.
  return (
    <>
      <KeyboardAwareScrollView
        // It hands on Reanimated's own scroll view, which its types don't say.
        ref={scrollRef as unknown as Ref<KeyboardAwareScrollViewRef>}
        // While a book is carried only the bookcase moves the page.
        scrollEnabled={!carrying}
        bottomOffset={OVER_KEYBOARD}
        mode="layout"
        disableScrollOnKeyboardHide
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={(_, height) => contentHeight.set(height)}
        onLayout={({ nativeEvent }) =>
          viewHeight.set(nativeEvent.layout.height)
        }
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
        // The page's top is above the first shelf, where iOS lets no code scroll without this.
        scrollToOverflowEnabled
        // What an empty page says stands in the middle of what the bars leave.
        contentContainerStyle={{ minHeight: room }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} />
        }
      >
        <PageTitle account>Home</PageTitle>
        <View className="grow gap-4 pb-6">
          <HomeTop
            title={reading.title}
            href={reading.href}
            beside={top.beside}
          >
            <SignInAgainCard />
            <PullProblem problem={problem} />
            {waits ? (
              <BooksHomeSkeleton />
            ) : top.card ? (
              <ContinueCard books={here} tile={tile} />
            ) : null}
          </HomeTop>
          {state === "failed" ? (
            <InTheRoom>
              <BooksUnread />
            </InTheRoom>
          ) : waits ? null : books.length === 0 ? (
            <InTheRoom>
              <EmptyState {...noBooks} />
            </InTheRoom>
          ) : HOME_LOOK === "bookcase" ? (
            <View
              style={{
                gap: SPACE.shelves - 16,
                paddingTop: top.card ? SPACE.shelves - 16 : 0,
              }}
            >
              <BookcaseSearch term={typed} onTerm={setTyped} />
              {found.length === 0 ? (
                <Text className="text-muted-foreground text-center text-[15px]">
                  No book has “{term.trim()}” in its title or author.
                </Text>
              ) : (
                <Bookcase
                  books={found}
                  all={books}
                  scroll={{ ref: scrollRef, offset, contentHeight, viewHeight }}
                  onDragging={setCarrying}
                  onOverBin={setOverBin}
                />
              )}
            </View>
          ) : (
            <View
              style={{
                gap: SPACE.shelves,
                // The column's own gap of 16 is there already.
                paddingTop: top.card ? SPACE.shelves - 16 : 0,
              }}
            >
              {shelves.map((shelf) =>
                shelf.books.length > 0 ? (
                  <Shelf
                    key={shelf.id}
                    label={shelf.title}
                    books={shelf.books}
                    href={shelf.href}
                    button={shelf.id === reading.id}
                  />
                ) : null,
              )}
            </View>
          )}
        </View>
      </KeyboardAwareScrollView>
      <StatusBar verticalBarBehaviorIOS="automatic" />
      {carrying ? <Bin hot={overBin} /> : null}
      <ScreenBar
        large
        account
        title="Home"
        right={HOME_LOOK === "bookcase" ? menu : undefined}
      />
    </>
  )
}
