// LOFI-FORK: a book's page (see docs/POLISH-DESIGN.md, FORK.md).
import { Stack, useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { BookX } from "lucide-react-native"
import { RefreshControl, ScrollView, View } from "react-native"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { ToneProvider } from "@/apple-look/Tone"
import { useColorUnderBars } from "@/apple-look/UnderBars"
import { toTheTabs } from "@/apple-look/goToSection"
import { colorOf } from "@/apple-look/tone"
import { type BookWithRelations } from "@/database/books"
import { useAvailableFormats } from "@/hooks/useAvailableFormats"
import { useIsFocused } from "@/hooks/useIsFocused"
import { useListAllServerBooks } from "@/hooks/useListAllServerBooks"
import { PLAIN_PAGE } from "@/modules/podcasts/showPage"
import { EmptyState } from "@/podcasts/EmptyState"
import { useEpisodeTop } from "@/podcasts/EpisodePane"
import { useLibraryAction } from "@/podcasts/ListState"
import { BelowBar, ScreenBar } from "@/podcasts/ScreenBar"
import { TopShade } from "@/podcasts/TopShade"
import { useBarOverPicture } from "@/podcasts/useBarOverPicture"
import { useClearTop } from "@/podcasts/useClearTop"
import { useGetBookQuery, useListBooksQuery } from "@/store/localApi"
import { useLazyGetBookQuery as useLazyGetServerBookQuery } from "@/store/serverApi"
import { type UUID } from "@/uuid"

import { BookBar } from "./BookBar"
import { BookButtons } from "./BookButtons"
import { BookInformation } from "./BookInformation"
import { BookPageSkeleton } from "./BookPageSkeleton"
import { BookHead, BookTop } from "./BookTop"
import { BookWordsTop } from "./BookWordsTop"
import { MoreShelves } from "./MoreShelves"
import { coverKind } from "./bookSizes"
import { BESIDE, OVER_TITLE } from "./pageLayout"
import { useBookActions } from "./useBookActions"
import { useBookColors } from "./useBookColors"
import { useWideTop } from "./useWideTop"

/** The book with this id. The library that is read already has it, so its page stands at once. */
function useBook(uuid: UUID) {
  const { data, isLoading, isUninitialized } = useGetBookQuery({ uuid })
  const { listed } = useListBooksQuery(undefined, {
    selectFromResult: ({ data: books }) => ({
      listed: books?.find((book) => book.uuid === uuid),
    }),
  })
  const waits = isLoading || isUninitialized
  return { book: data ?? (waits ? listed : undefined), waits }
}

export function BookPage({ uuid }: { uuid: UUID }) {
  const router = useRouter()
  const clearTop = useClearTop()
  const { book, waits } = useBook(uuid)
  const toLibrary = useLibraryAction("books")
  function goBack() {
    if (router.canGoBack()) router.back()
    else toTheTabs(router, "books")
  }
  return (
    <>
      {book ? (
        <Page book={book} goBack={goBack} />
      ) : waits ? (
        <BookPageSkeleton />
      ) : (
        <BelowBar>
          <EmptyState
            icon={BookX}
            title="Book Not Found"
            body="This book isn’t in your library any more."
            action={toLibrary}
          />
        </BelowBar>
      )}
      <Stack.Screen
        options={
          // The bar's buttons stand on the cover's dark colour in a light theme too.
          book || waits
            ? { ...clearTop, headerUserInterfaceStyle: "dark" }
            : clearTop
        }
      />
      {book ? null : <ScreenBar title="Book" titleHidden />}
    </>
  )
}

/**
 * All of the page has the colour of the book's cover. The cover stands over the words and the
 * buttons right under it. On a wide page both stand at the left of the words, and on the open
 * iPhone Duo they have the left half.
 */
function Page({
  book,
  goBack,
}: {
  book: BookWithRelations
  goBack: () => void
}) {
  const page = useBookColors(book)?.page ?? PLAIN_PAGE
  const beside = useStandingFold() !== null
  const { barHeight, away, onScroll } = useBarOverPicture()
  // The cover starts where an episode's picture does.
  const { marginTop } = useEpisodeTop()
  const wide = useWideTop(coverKind(book))
  const focused = useIsFocused()
  useColorUnderBars(focused ? page : null)
  const available = useAvailableFormats(book)
  const { refetch } = useListAllServerBooks()
  const act = useBookActions(book, {
    // The page of a book that goes closes first. Otherwise it stays.
    onRemove: (wholeBook) => {
      if (wholeBook) goBack()
    },
    onRemoved: refetch,
  })
  const [getServerBook, { isLoading }] = useLazyGetServerBookQuery()
  const { serverUuid } = book
  const ground = { backgroundColor: colorOf(page) }
  const buttons = (
    <BookButtons
      book={book}
      available={available}
      act={act}
      width={wide?.column}
    />
  )
  return (
    <>
      <ToneProvider cover={page}>
        <Halves
          left={
            <View
              className="flex-1"
              style={[ground, { paddingTop: BESIDE.cover }]}
            >
              <BookHead book={book} beside>
                {buttons}
              </BookHead>
            </View>
          }
        >
          <ScrollView
            className="flex-1"
            style={ground}
            contentInsetAdjustmentBehavior="automatic"
            scrollEventThrottle={32}
            onScroll={onScroll}
            refreshControl={
              serverUuid ? (
                <RefreshControl
                  refreshing={isLoading}
                  tintColor="#ffffff"
                  onRefresh={() => {
                    void getServerBook({ serverUuid, bookUuid: book.uuid })
                  }}
                />
              ) : undefined
            }
          >
            <BookTop
              top={beside ? 0 : (wide?.top ?? marginTop)}
              title={beside ? BESIDE.title - barHeight : OVER_TITLE}
              wide={wide}
              head={
                beside ? null : (
                  <BookHead book={book} wide={wide}>
                    {buttons}
                  </BookHead>
                )
              }
            >
              <BookWordsTop
                book={book}
                available={available}
                lines={beside || wide ? 8 : 3}
              />
            </BookTop>
            <BookInformation book={book} />
            <MoreShelves book={book} />
          </ScrollView>
          <TopShade page={colorOf(page)} shown={away} barHeight={barHeight} />
        </Halves>
        {focused ? (
          <StatusBar style="light" verticalBarBehaviorIOS="automatic" />
        ) : null}
      </ToneProvider>
      <BookBar book={book} available={available} act={act} />
    </>
  )
}
