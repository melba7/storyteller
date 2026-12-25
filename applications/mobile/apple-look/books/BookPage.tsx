// LOFI-FORK: a book's page (see docs/POLISH-DESIGN.md, FORK.md).
import { Stack, useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { BookX } from "lucide-react-native"
import { type ReactNode } from "react"
import { RefreshControl, ScrollView, View } from "react-native"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { SectionHeader } from "@/apple-look/SectionHeader"
import { ToneProvider } from "@/apple-look/Tone"
import { useColorUnderBars } from "@/apple-look/UnderBars"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { lyingFold } from "@/apple-look/foldRules"
import { toTheTabs } from "@/apple-look/goToSection"
import { SPACE } from "@/apple-look/look"
import { colorOf } from "@/apple-look/tone"
import { useHalfFolded } from "@/apple-look/useHalfFolded"
import { type BookWithRelations } from "@/database/books"
import { useAvailableFormats } from "@/hooks/useAvailableFormats"
import { useIsFocused } from "@/hooks/useIsFocused"
import { useListAllServerBooks } from "@/hooks/useListAllServerBooks"
import { PLAIN_PAGE } from "@/modules/podcasts/showPage"
import { EmptyState } from "@/podcasts/EmptyState"
import { useEpisodeTop } from "@/podcasts/EpisodePane"
import { BelowBar, ScreenBar } from "@/podcasts/ScreenBar"
import { TopShade } from "@/podcasts/TopShade"
import { useBarOverPicture } from "@/podcasts/useBarOverPicture"
import { useClearTop } from "@/podcasts/useClearTop"
import { usePageFrame } from "@/podcasts/usePageFrame"
import { useGetBookQuery, useListBooksQuery } from "@/store/localApi"
import { useLazyGetBookQuery as useLazyGetServerBookQuery } from "@/store/serverApi"
import { type UUID } from "@/uuid"

import { BookButtons } from "./BookButtons"
import { BookCover } from "./BookCover"
import { BookPageSkeleton } from "./BookPageSkeleton"
import { BookPills } from "./BookPills"
import { BookText } from "./BookText"
import { BookWordsTop } from "./BookWordsTop"
import { InfoColumns } from "./InfoColumns"
import { LowWords } from "./LowWords"
import { MoreShelves } from "./MoreShelves"
import { PageLinks } from "./PageLinks"
import { BESIDE, infoRows, overTitle, pageCover } from "./bookPage"
import { coverHeight, coverKind } from "./bookSizes"
import { useBookActions } from "./useBookActions"
import { useBookColors } from "./useBookColors"
import { useLowCover } from "./useLowCover"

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
            body="This book isn't in your library any more."
            action={{ label: "Back", onPress: goBack }}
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
      <ScreenBar title={book?.title ?? "Book"} titleHidden />
    </>
  )
}

/**
 * All of the page has the colour of the book's cover. The cover and the buttons stand over the
 * words, or on the open iPhone Duo beside them.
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
  const { place, marginTop } = useEpisodeTop()
  const kind = coverKind(book)
  const low = useLowCover(kind)
  const window = useWindowFrame()
  const { width } = usePageFrame()
  const bent = useHalfFolded()
  const cover = coverHeight(
    pageCover({ width, height: window.height }, kind, false),
    kind,
  )
  const title = beside
    ? BESIDE.title - barHeight
    : (low?.title ??
      overTitle({ top: place.top, cover }, bent ? lyingFold(window) : null))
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
  const buttons = <BookButtons book={book} available={available} act={act} />
  return (
    <ToneProvider cover={page}>
      <Halves
        left={
          <View
            className="flex-1"
            style={[ground, { paddingTop: BESIDE.cover }]}
          >
            <Head book={book} beside>
              {buttons}
            </Head>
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
          {beside || low ? null : (
            <View style={{ marginTop }}>
              <Head book={book}>{buttons}</Head>
            </View>
          )}
          {low ? (
            <View
              pointerEvents="none"
              className="absolute"
              style={{ top: low.top, left: low.left }}
            >
              <BookCover alone book={book} width={low.cover} />
            </View>
          ) : null}
          <LowWords room={low?.words}>
            <Words
              book={book}
              top={title}
              lines={beside || low ? 8 : 4}
              buttons={low ? buttons : null}
            >
              <BookPills book={book} available={available} act={act} />
            </Words>
          </LowWords>
          <MoreShelves book={book} />
        </ScrollView>
        <TopShade page={colorOf(page)} shown={away} barHeight={barHeight} />
      </Halves>
      {focused ? (
        <StatusBar style="light" verticalBarBehaviorIOS="automatic" />
      ) : null}
    </ToneProvider>
  )
}

/** The cover, alone, and under it the buttons. */
function Head({
  book,
  beside = false,
  children,
}: {
  book: BookWithRelations
  beside?: boolean
  children: ReactNode
}) {
  const { height } = useWindowFrame()
  const { left, right, width } = usePageFrame()
  return (
    <View
      className="items-center"
      style={{
        paddingLeft: left,
        paddingRight: right,
        gap: beside ? BESIDE.underCover : SPACE.gridRows,
      }}
    >
      <View pointerEvents="none">
        <BookCover
          alone
          book={book}
          width={pageCover({ width, height }, coverKind(book), beside)}
        />
      </View>
      {children}
    </View>
  )
}

/** Title and people, the quiet pills, what the book is about, and what else is known of it. */
function Words({
  book,
  top,
  lines,
  buttons,
  children,
}: {
  book: BookWithRelations
  /** How far the title begins under the bar, or under the buttons where the cover is over it. */
  top: number
  /** How many lines of the text stand there before "More". */
  lines: number
  /** The page's main buttons, where they stand under the names and not under the cover. */
  buttons: ReactNode
  children: ReactNode
}) {
  const { left, right } = usePageFrame()
  const facts = infoRows(book)
  return (
    <View
      style={{
        paddingLeft: left,
        paddingRight: right,
        marginTop: top,
        paddingBottom: SPACE.shelves,
      }}
    >
      {/* On a wide upright page the lines stay short enough to read. */}
      <View className="w-full max-w-[720px]">
        <BookWordsTop book={book} />
        {buttons ? <View className="flex-row pt-4">{buttons}</View> : null}
        <View className="pt-3.5">{children}</View>
        {book.description ? (
          <View className="pt-4">
            <BookText
              key={book.uuid}
              description={book.description}
              lines={lines}
            />
          </View>
        ) : null}
        {facts.length ? (
          <View style={{ paddingTop: SPACE.underCard }}>
            <SectionHeader title="Information" />
            <View style={{ paddingTop: SPACE.underHeading }}>
              <InfoColumns
                facts={facts.map(({ label, value, links }) => ({
                  label,
                  value,
                  ...(links
                    ? {
                        around: (fact) => (
                          <PageLinks
                            links={links}
                            label={`Open ${label.toLowerCase()}`}
                          >
                            {fact}
                          </PageLinks>
                        ),
                      }
                    : {}),
                }))}
              />
            </View>
          </View>
        ) : null}
      </View>
    </View>
  )
}
