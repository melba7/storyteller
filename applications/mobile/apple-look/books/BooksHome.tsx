// LOFI-FORK: Books' Home (see docs/POLISH-DESIGN.md, FORK.md).
import * as DocumentPicker from "expo-document-picker"
import { Link, useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { useEffect, useMemo, useRef } from "react"
import {
  RefreshControl,
  ScrollView,
  type ScrollViewInstance,
  View,
} from "react-native"

import {
  filterCurrentlyReading,
  filterNextUp,
  filterRead,
  filterRecentlyAdded,
  filterStartReading,
} from "@/app/(root)/shelf/[type]"
import { BooksHomeBar } from "@/apple-look/BooksHomeBar"
import { BooksHomeSkeleton } from "@/apple-look/BooksHomeSkeleton"
import { ContinueCard } from "@/apple-look/ContinueCard"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { useLargeBarHeight } from "@/apple-look/useLargeBarHeight"
import { MiniPlayerWidget } from "@/components/MiniPlayerWidget"
import { Shelf } from "@/components/Shelf"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { type Collection } from "@/database/collections"
import { useIsFocused } from "@/hooks/useIsFocused"
import { useListAllServerBooks } from "@/hooks/useListAllServerBooks"
import { SignInAgainCard } from "@/lofi/SignInAgainCard"
import { pushOnce } from "@/modules/podcasts/routes"
import { bookImported } from "@/store/actions"
import { useAppDispatch } from "@/store/appState"
import {
  useListBooksQuery as useListLocalBooksQuery,
  useListCollectionsQuery,
} from "@/store/localApi"

const EMPTY_BOOKS: BookWithRelations[] = []
const EMPTY_COLLECTIONS: Collection[] = []

async function pickBookFile() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/epub+zip", "application/epub"],
    copyToCacheDirectory: true,
  })

  if (result.canceled || !result.assets[0]) return null

  return result.assets[0].uri
}

export function BooksHome() {
  const router = useRouter()
  const dispatch = useAppDispatch()

  const { isLoading, refetch } = useListAllServerBooks()
  // "You don't have any books" flashed before the books were read
  const {
    data: liveBooks = EMPTY_BOOKS,
    isSuccess: hasReadBooks,
    isError: readFailed,
  } = useListLocalBooksQuery()
  const { data: collections = EMPTY_COLLECTIONS } = useListCollectionsQuery()

  const staleBooksRef = useRef<BookWithRelations[]>(liveBooks)

  const isFocused = useIsFocused()
  // A page that opens before the books are read (the widget starts the app with the player) leaves
  // no list to keep. Without the live one this page said that there are no books.
  const books =
    isFocused || !staleBooksRef.current.length
      ? liveBooks
      : staleBooksRef.current

  useEffect(() => {
    if (isFocused || !staleBooksRef.current.length) {
      staleBooksRef.current = liveBooks
    }
  }, [isFocused, liveBooks])

  const onDevice = useMemo(() => {
    return books
      .filter(
        (book) =>
          book.audiobook?.downloadStatus === "DOWNLOADED" ||
          book.ebook?.downloadStatus === "DOWNLOADED" ||
          book.readaloud?.downloadStatus === "DOWNLOADED",
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf(),
      )
  }, [books])

  const currentlyReading = useMemo(() => {
    return filterCurrentlyReading(books)
  }, [books])

  const read = useMemo(() => filterRead(books), [books])

  const nextUp = useMemo(() => filterNextUp(books), [books])

  const startReading = useMemo(() => filterStartReading(books), [books])

  const recentlyAdded = useMemo(() => filterRecentlyAdded(books), [books])

  const booksByCollection = useMemo(
    () =>
      Object.fromEntries(
        collections.map((collection) => [
          collection.uuid,
          books
            .filter((book) =>
              book.collections.some((c) => c.uuid === collection.uuid),
            )
            .sort(
              (a, b) =>
                new Date(b.createdAt).valueOf() -
                new Date(a.createdAt).valueOf(),
            ),
        ]),
      ),
    [books, collections],
  )

  const scrollViewRef = useRef<ScrollViewInstance>(null)
  const barHeight = useLargeBarHeight()

  async function importBook() {
    const uri = await pickBookFile()
    if (uri) dispatch(bookImported({ url: uri, from: "home" }))
  }

  function openSettings() {
    pushOnce(router, "/settings")
  }

  const shelves = (
    <ScrollView
      className="w-full"
      contentContainerClassName="gap-7"
      contentInsetAdjustmentBehavior="automatic"
      // The page's top is above the first shelf, where iOS lets no code scroll without this.
      scrollToOverflowEnabled
      ref={scrollViewRef}
      refreshControl={
        <RefreshControl
          refreshing={isLoading}
          onRefresh={() => {
            refetch()
          }}
        />
      }
    >
      {/* the Books | Podcasts switch and the Continue card */}
      <View className="gap-4">
        <SectionSwitch current="books" />
        <SignInAgainCard />
        {hasReadBooks ? (
          <ContinueCard books={books} />
        ) : readFailed ? null : (
          // A failed read must not leave the loading shapes up for ever.
          <BooksHomeSkeleton />
        )}
      </View>
      {/* what one reads and has read comes first */}
      <Shelf
        label="Currently reading"
        books={currentlyReading}
        href={{
          pathname: "/shelf/[type]",
          params: { type: "currently-reading" },
        }}
      />
      <Shelf
        label="Read"
        books={read}
        href={{ pathname: "/shelf/[type]", params: { type: "read" } }}
      />
      <Shelf
        label="On this device"
        books={onDevice}
        href={{ pathname: "/shelf/[type]", params: { type: "on-device" } }}
      />
      <Shelf
        label="Next up"
        books={nextUp}
        href={{ pathname: "/shelf/[type]", params: { type: "next-up" } }}
      />
      <Shelf
        label="Start reading"
        books={startReading}
        href={{
          pathname: "/shelf/[type]",
          params: { type: "start-reading" },
        }}
      />
      <Shelf
        label="Recently added"
        books={recentlyAdded}
        href={{
          pathname: "/shelf/[type]",
          params: { type: "recently-added" },
        }}
      />
      {collections.map((collection) => (
        <Shelf
          key={collection.uuid}
          label={collection.name}
          books={booksByCollection[collection.uuid] ?? []}
          href={{
            pathname: "/collection/[uuid]",
            params: {
              uuid: collection.uuid,
            },
          }}
        />
      ))}
      {hasReadBooks &&
        books.length === 0 && (
          // 16 pt from the side on a small iPhone, like the title
          <View className="bg-secondary mx-safe-or-4 plus:mx-safe-or-5 gap-4 rounded-2xl p-4">
            <Text>You don’t have any books available, yet!</Text>
            <Text>
              You can{" "}
              <Link href="/server">
                <Text className="text-link">
                  connect to a Storyteller instance
                </Text>
              </Link>{" "}
              to download some.
            </Text>
          </View>
        )}
      {/* Spacer for the miniplayer */}
      <View className="h-40 w-full" />
    </ScrollView>
  )

  // The list comes first so that iOS can shrink the large title as it scrolls.
  return (
    <>
      {shelves}
      <StatusBar verticalBarBehaviorIOS="automatic" />
      <BooksHomeBar
        onImportBook={importBook}
        onOpenSettings={openSettings}
        onScrollToTop={() => {
          scrollViewRef.current?.scrollTo({ y: -barHeight, animated: true })
        }}
      />
      <MiniPlayerWidget />
    </>
  )
}
