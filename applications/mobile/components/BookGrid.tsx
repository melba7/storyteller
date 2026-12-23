import { LegendList } from "@legendapp/list/react-native"
import { Stack as RouterStack } from "expo-router"
import { LibraryBig, TriangleAlert } from "lucide-react-native"
import { type ComponentProps, type ReactNode } from "react"
import { RefreshControl, View, useWindowDimensions } from "react-native"
import {
  KeyboardAwareScrollView,
  KeyboardGestureArea,
} from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { withUniwind } from "uniwind"

import { GridSkeleton } from "@/apple-look/GridSkeleton"
import { LargeTitleBar } from "@/apple-look/LargeTitleBar"
import { pageSide } from "@/apple-look/pageSides"
import { useGridPlace } from "@/apple-look/useGridPlace"
import { type BookWithRelations } from "@/database/books"
import { useListAllServerBooks } from "@/hooks/useListAllServerBooks"
import { usesSystemHeader } from "@/lib/nativeChrome"
import { EmptyState } from "@/podcasts/EmptyState"
import { useListBooksQuery } from "@/store/localApi"

import { BackButton } from "./BackButton"
import { BookThumbnail } from "./BookThumbnail"
import { MiniPlayerWidget } from "./MiniPlayerWidget"
import { ScreenBackButton } from "./ScreenBackButton"
import { calculateBookGridLayout } from "./bookGridLayout"
import { Stack } from "./ui/Stack"
import { Text } from "./ui/text"

const BookLegendList = withUniwind(LegendList<BookWithRelations>)

interface Props {
  title: string
  books: BookWithRelations[]
  /** What the page shows when there are no books. */
  empty?: ComponentProps<typeof EmptyState>
  header?: ReactNode
  refreshable?: boolean
}

export function BookGrid({
  title,
  books,
  empty = {
    icon: LibraryBig,
    title: "No books here",
    body: "Books show here once your library has them.",
  },
  header,
  refreshable = true,
}: Props) {
  const dimensions = useWindowDimensions()
  const insets = useSafeAreaInsets()

  const { isLoading, refetch } = useListAllServerBooks()
  // The books on the phone are not read yet, so an empty list says nothing about them.
  const { isSuccess, isError } = useListBooksQuery()
  const reading = !isSuccess && !isError

  const { numColumns, thumbnailWidth } = calculateBookGridLayout(
    dimensions.width - insets.left - insets.right,
    pageSide(dimensions.width),
  )

  // Not a new list for the new columns: that one starts at its top, under a new search field.
  const gridPlace = useGridPlace(numColumns)
  // Books that could not be read are not the same as no books. While the server's books are
  // first fetched it says nothing, or "No books here" flashes under the refresh spinner. A page
  // without pull to refresh has no spinner, so it says its own line instead of staying blank.
  const nothing = refreshable && isLoading ? null : isError ? (
    <EmptyState
      icon={TriangleAlert}
      title="Couldn’t read your books"
      body="Close the app and open it again."
      tone="error"
    />
  ) : (
    <EmptyState {...empty} />
  )

  const bookCount = (className: string) =>
    reading ? (
      // The line keeps its room, so the grid does not move down when the count comes.
      <Text className={className} aria-hidden>
        {"\u00a0"}
      </Text>
    ) : books.length ? (
      <Text className={className}>
        {`${books.length} ${books.length === 1 ? "book" : "books"}`}
      </Text>
    ) : null

  const list = (
    <BookLegendList
      {...gridPlace}
      className="flex-1"
      contentContainerClassName="px-safe-or-[10px] plus:px-safe-or-[14px]"
      data={books}
      ListHeaderComponent={
        usesSystemHeader ? (
          <>
            {header}
            {bookCount("text-muted-foreground px-1.5 pb-2 text-[13px]")}
          </>
        ) : undefined
      }
      numColumns={numColumns}
      // About a cover with its title: how far the list reaches until it has measured its rows.
      estimatedItemSize={Math.round(thumbnailWidth * 1.7)}
      // The list draws a book anew only when the book or this changes.
      extraData={thumbnailWidth}
      keyExtractor={(book) => book.uuid}
      recycleItems
      drawDistance={dimensions.height}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="always"
      renderScrollComponent={(props) => (
        <KeyboardAwareScrollView
          {...props}
          contentInsetAdjustmentBehavior={
            usesSystemHeader ? "automatic" : "never"
          }
          // Without these two the page slides under its title as the keyboard goes away.
          mode="layout"
          disableScrollOnKeyboardHide
        />
      )}
      refreshControl={
        refreshable ? (
          <RefreshControl
            refreshing={isLoading}
            onRefresh={() => {
              refetch()
            }}
          />
        ) : undefined
      }
      renderItem={({ item: book }) => (
        <View className="mx-1.5 my-3" style={{ width: thumbnailWidth }}>
          <BookThumbnail book={book} width={thumbnailWidth} />
        </View>
      )}
      ListFooterComponent={
        <>
          {reading ? (
            <GridSkeleton columns={numColumns} width={thumbnailWidth} />
          ) : books.length === 0 ? (
            nothing
          ) : null}
          <View className="h-40 w-full" />
        </>
      }
    />
  )

  if (usesSystemHeader) {
    // The list comes first so that iOS can shrink the large title as it scrolls. The
    // keyboard gesture area is left out here because a wrapping view stops that; the list's
    // interactive keyboard dismissal does the same job on iOS.
    return (
      <>
        {list}
        {/* Header options rather than views, so that iOS is free to host the
            bar — and the back action in particular — in the iPhone Duo rail. */}
        <RouterStack.Header style={{ shadowColor: "transparent" }} />
        <LargeTitleBar large title={title} />
        <ScreenBackButton />
        <MiniPlayerWidget />
      </>
    )
  }

  return (
    <Stack className="pt-safe flex-1 items-stretch">
      <View className="px-safe-or-2 w-full flex-row items-center justify-start gap-2 self-start">
        <BackButton />

        <Text className="my-2" variant="h3">
          {title}
        </Text>

        {bookCount("text-muted-foreground mr-4 ml-auto text-sm")}
      </View>

      {header}

      <KeyboardGestureArea style={{ flex: 1 }} enableSwipeToDismiss>
        {list}
      </KeyboardGestureArea>
      <MiniPlayerWidget />
    </Stack>
  )
}
