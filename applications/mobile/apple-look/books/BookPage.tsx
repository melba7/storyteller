// LOFI-FORK: a book's page (see docs/POLISH-DESIGN.md, FORK.md).
import { Stack, useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { BookX } from "lucide-react-native"
import { type ReactNode } from "react"
import { RefreshControl, ScrollView, View } from "react-native"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { SectionHeader } from "@/apple-look/SectionHeader"
import { ToneProvider } from "@/apple-look/Tone"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { SPACE } from "@/apple-look/look"
import { colorOf } from "@/apple-look/tone"
import { type BookWithRelations } from "@/database/books"
import { useAvailableFormats } from "@/hooks/useAvailableFormats"
import { useIsFocused } from "@/hooks/useIsFocused"
import { useListAllServerBooks } from "@/hooks/useListAllServerBooks"
import { PLAIN_PAGE } from "@/modules/podcasts/showPage"
import { EmptyState } from "@/podcasts/EmptyState"
import { BelowBar, ScreenBar } from "@/podcasts/ScreenBar"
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
import { PageLinks } from "./PageLinks"
import { infoRows, pageCover } from "./bookPage"
import { coverKind } from "./bookSizes"
import { useBookActions } from "./useBookActions"
import { useBookColors } from "./useBookColors"

/** The page's colour begins at the glass's upper edge, so no band of blur lies over it. */
const CLEAR_TOP = { scrollEdgeEffects: { top: "soft" } } as const
/** Under the bar: the cover's edge where it stands over the words. */
const OVER_COVER = 8
/** In the open phone's left half the cover starts where the title's letters do at the right. */
const BESIDE = { top: 40, underCover: 24, title: 9 } as const
/** What the page keeps free under its end, for the mini player. */
const PAGE_END = 120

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
  const { book, waits } = useBook(uuid)
  function goBack() {
    if (router.canGoBack()) router.back()
    else router.replace("/")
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
      <Stack.Screen options={CLEAR_TOP} />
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
  const focused = useIsFocused()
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
          <View className="flex-1" style={[ground, { paddingTop: BESIDE.top }]}>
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
          {beside ? null : (
            <View style={{ paddingTop: OVER_COVER }}>
              <Head book={book}>{buttons}</Head>
            </View>
          )}
          <Words book={book} beside={beside}>
            <BookPills book={book} available={available} act={act} />
          </Words>
        </ScrollView>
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
  beside,
  children,
}: {
  book: BookWithRelations
  beside: boolean
  children: ReactNode
}) {
  const { left, right } = usePageFrame()
  const facts = infoRows(book)
  return (
    <View
      style={{
        paddingLeft: left,
        paddingRight: right,
        paddingTop: beside ? BESIDE.title : 18,
        paddingBottom: PAGE_END,
      }}
    >
      {/* On a wide upright page the lines stay short enough to read. */}
      <View className="w-full max-w-[720px]">
        <BookWordsTop book={book} />
        <View className="pt-3.5">{children}</View>
        {book.description ? (
          <View className="pt-4">
            <BookText
              key={book.uuid}
              description={book.description}
              lines={beside ? 8 : 4}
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
