// LOFI-FORK: Books' Home (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { LibraryBig } from "lucide-react-native"
import { RefreshControl, ScrollView, View } from "react-native"

import { BooksHomeSkeleton } from "@/apple-look/BooksHomeSkeleton"
import { ContinueCard } from "@/apple-look/ContinueCard"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { SPACE } from "@/apple-look/look"
import { MiniPlayerWidget } from "@/components/MiniPlayerWidget"
import { Shelf } from "@/components/Shelf"
import { useListAllServerBooks } from "@/hooks/useListAllServerBooks"
import { SignInAgainCard } from "@/lofi/SignInAgainCard"
import { pushOnce } from "@/modules/podcasts/routes"
import { EmptyState } from "@/podcasts/EmptyState"
import { ScreenBar } from "@/podcasts/ScreenBar"

import { BooksUnread } from "./BooksGrid"
import { useBooks, useShelves } from "./useBooks"

/** What a library without a single book says, and the way to its books. */
export function NoBooksYet() {
  const router = useRouter()
  return (
    <EmptyState
      icon={LibraryBig}
      title="No Books Yet"
      body="They come from your Storyteller server. Library can also import a book from your files."
      action={{
        label: "Connect a Server",
        onPress: () => pushOnce(router, "/server"),
      }}
    />
  )
}

/** The book Mo is in, then the shelves: what is read now and what was read come first. */
export function BooksHome() {
  const { isLoading, refetch } = useListAllServerBooks()
  const { books, state } = useBooks()
  const shelves = useShelves(books)
  // The page's first view is what scrolls, so that iOS can shrink the large title.
  return (
    <>
      <ScrollView
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
        // The page's top is above the first shelf, where iOS lets no code scroll without this.
        scrollToOverflowEnabled
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={refetch} />
        }
      >
        <View className="gap-4 pt-1 pb-6">
          <SectionSwitch current="books" />
          <SignInAgainCard />
          {state === "reading" ? (
            <BooksHomeSkeleton />
          ) : state === "failed" ? (
            <BooksUnread />
          ) : books.length === 0 ? (
            // Until the servers have answered there may be books on their way.
            isLoading ? (
              <BooksHomeSkeleton />
            ) : (
              <NoBooksYet />
            )
          ) : (
            <View style={{ gap: SPACE.shelves }}>
              <ContinueCard books={books} />
              {shelves.map((shelf) =>
                shelf.books.length > 0 ? (
                  <Shelf
                    key={shelf.id}
                    label={shelf.title}
                    books={shelf.books}
                    href={shelf.href}
                  />
                ) : null,
              )}
            </View>
          )}
        </View>
        {/* The room for the mini player. */}
        <View className="h-32 w-full" />
      </ScrollView>
      <StatusBar verticalBarBehaviorIOS="automatic" />
      <ScreenBar large account title="Home" />
      <MiniPlayerWidget />
    </>
  )
}
