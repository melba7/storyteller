// LOFI-FORK: a grid of books that a page scrolls (see docs/POLISH-DESIGN.md, FORK.md).
import { LegendList } from "@legendapp/list/react-native"
import { TriangleAlert } from "lucide-react-native"
import { type ComponentProps, type ReactNode, useMemo } from "react"
import { RefreshControl, View } from "react-native"

import { GridSkeleton } from "@/apple-look/GridSkeleton"
import { useInTabs } from "@/apple-look/InTabs"
import { PageTitle } from "@/apple-look/PageTitle"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { SPACE } from "@/apple-look/look"
import { useFontScale } from "@/apple-look/useFontScale"
import { useGridPlace } from "@/apple-look/useGridPlace"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { usesSystemHeader } from "@/lib/nativeChrome"
import { EmptyState } from "@/podcasts/EmptyState"
import { useFreeHeight } from "@/podcasts/ListState"
import { useGridFrame, usePageFrame } from "@/podcasts/usePageFrame"
import { useAppDispatch } from "@/store/appState"
import { localApi, useListBooksQuery } from "@/store/localApi"

import { BookTile } from "./BookTile"
import { coverHeight, rowOfCovers, underCover } from "./bookSizes"
import { cellShift, rowOf } from "./gridCells"
import { type About, countLine } from "./tileWords"
import { useMarksTexts } from "./useMarksTexts"
import { useRefreshBooks } from "./useRefreshBooks"

/**
 * What a page says when its books can't be read. A pull or a tap asks the phone once more. It has no
 * query of its own: one that appears after a failure asks again at once, so the page went round
 * between the failure and the still shapes without an end, and the app never got past its start.
 */
export function BooksUnread() {
  const dispatch = useAppDispatch()
  function again() {
    void dispatch(
      localApi.endpoints.listBooks.initiate(undefined, {
        subscribe: false,
        forceRefetch: true,
      }),
    )
  }
  return (
    <EmptyState
      icon={TriangleAlert}
      title="Your Books Couldn’t Be Read"
      body="They are still on this phone."
      tone="error"
      action={{ label: "Try Again", onPress: again }}
    />
  )
}

/** The line under a page's title after a pull that did not reach the server. */
export function PullProblem({ problem }: { problem: string | null }) {
  const { left, right } = usePageFrame()
  return problem ? (
    <Text
      variant="second"
      className="text-destructive"
      style={{
        paddingLeft: left,
        paddingRight: right,
        paddingBottom: SPACE.underHeading,
      }}
      accessibilityRole="alert"
    >
      {problem}
    </Text>
  ) : null
}

/**
 * The books of a page as a grid of covers, all of a row on one line. Above them stands the page's
 * `header`, which brings its own sides, and how many there are. While the books are read, still
 * shapes stand in their places. It is the page's first view and scrolls it.
 */
export function BooksGrid({
  title,
  long = false,
  books,
  empty,
  header,
  count = true,
  refreshable = true,
  ready = true,
  about,
}: {
  /** The page's title, unless the `header` brings it. */
  title?: string
  /** Whether it needs more than one line (`useLongTitle()`). */
  long?: boolean
  books: BookWithRelations[]
  /** What the page says when there are no books. */
  empty: ComponentProps<typeof EmptyState>
  header?: ReactNode
  /** Whether it says how many books there are. */
  count?: boolean
  refreshable?: boolean
  /** False while what the page is about is still read. */
  ready?: boolean
  /** The author or the series that the page is about, which no line under a cover repeats. */
  about?: About | undefined
}) {
  const { height } = useWindowFrame()
  const fontScale = useFontScale()
  const { refreshing, refresh, problem } = useRefreshBooks()
  // The books on the phone are not read yet, so an empty list says nothing about them.
  const { isSuccess, isError } = useListBooksQuery()
  const reading = !isError && !(isSuccess && ready)
  const marks = useMarksTexts()
  const inTabs = useInTabs()
  const room = useFreeHeight()
  const grid = useGridFrame("books")
  const { columns, cell, middle, left, right } = grid
  // Not a new list for the new columns: that one starts at its top.
  const place = useGridPlace(columns)
  // The list draws a book anew only when the book or this changes, not when it moves to another
  // column because the order has changed.
  const layout = useMemo(
    () => ({ books, columns, cell, middle, marks, fontScale }),
    [books, columns, cell, middle, marks, fontScale],
  )
  // Books that could not be read are not the same as no books. While the server's books are first
  // fetched it says nothing, or "No Books Here" flashes under the refresh spinner.
  const nothing =
    refreshable && refreshing ? null : isError ? (
      <BooksUnread />
    ) : (
      <EmptyState {...empty} />
    )

  return (
    <LegendList
      {...place}
      // The list makes itself as narrow as one cover when the sides of the window before still stand
      // on a smaller one, as they do for a moment when the phone folds. It has to fill the page.
      style={{ flex: 1, width: "100%" }}
      contentInsetAdjustmentBehavior={usesSystemHeader ? "automatic" : "never"}
      contentContainerStyle={{
        paddingLeft: left,
        paddingRight: right,
        // What a page without books says stands in the middle of what the bars leave.
        ...(books.length === 0 && !reading ? { minHeight: room } : {}),
      }}
      ListFooterComponentStyle={{ flexGrow: 1 }}
      data={books}
      numColumns={columns}
      // How far the list reaches until it has measured its rows: as high as one of books is.
      estimatedItemSize={Math.round(
        coverHeight(cell, "text") + underCover(fontScale) + SPACE.gridRows,
      )}
      extraData={layout}
      keyExtractor={(book) => book.uuid}
      recycleItems
      drawDistance={height}
      ListHeaderComponent={
        <>
          <View style={{ marginLeft: -left, marginRight: -right }}>
            {title ? <PageTitle whole={long}>{title}</PageTitle> : null}
            {header}
            <PullProblem problem={problem} />
          </View>
          {count && (reading || books.length > 0) ? (
            <Text
              variant="second"
              className="text-muted-foreground"
              style={{ paddingBottom: SPACE.underFacts }}
              aria-hidden={reading}
            >
              {/* The line keeps its room, so the grid does not move down when the count comes. */}
              {reading ? "\u00a0" : countLine(books, about)}
            </Text>
          ) : null}
        </>
      }
      refreshControl={
        refreshable ? (
          <RefreshControl refreshing={refreshing} onRefresh={refresh} />
        ) : undefined
      }
      renderItem={({ item: book, index }) => (
        <View
          style={{
            width: cell,
            marginLeft: cellShift(grid, index % columns),
            paddingBottom: SPACE.gridRows,
          }}
        >
          <BookTile
            book={book}
            width={cell}
            room={rowOfCovers(books.slice(...rowOf(index, columns)), cell)}
            about={about}
            marks={marks}
          />
        </View>
      )}
      ListFooterComponent={
        <>
          {reading ? (
            <GridSkeleton grid={grid} />
          ) : books.length === 0 ? (
            nothing
          ) : null}
          {/* The room for a page's own mini player, where no tab bar carries the app's. */}
          {inTabs ? null : <View className="h-32 w-full" />}
        </>
      }
    />
  )
}
