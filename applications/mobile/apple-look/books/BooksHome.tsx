// LOFI-FORK: Books' Home (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { LibraryBig } from "lucide-react-native"
import { RefreshControl, ScrollView, View } from "react-native"

import { BooksHomeSkeleton } from "@/apple-look/BooksHomeSkeleton"
import { ContinueCard } from "@/apple-look/ContinueCard"
import { useStandingFold } from "@/apple-look/Halves"
import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { topOfHome, withoutTop } from "@/apple-look/continueCard"
import { SPACE } from "@/apple-look/look"
import { ACCOUNT_SERVER_HREF } from "@/apple-look/settings/places"
import { Shelf } from "@/components/Shelf"
import { SignInAgainCard } from "@/lofi/SignInAgainCard"
import { pushOnce } from "@/modules/podcasts/routes"
import { EmptyState } from "@/podcasts/EmptyState"
import { InTheRoom, useFreeHeight } from "@/podcasts/ListState"
import { ScreenBar } from "@/podcasts/ScreenBar"

import { BooksUnread, PullProblem } from "./BooksGrid"
import { useBooks, useShelves } from "./useBooks"
import { useRefreshBooks } from "./useRefreshBooks"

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
        onPress: () => pushOnce(router, ACCOUNT_SERVER_HREF),
      }}
    />
  )
}

/** The book Mo is in, then the shelves: what is read now and what was read come first. */
export function BooksHome() {
  const { refreshing, refresh, problem } = useRefreshBooks()
  const { books, state } = useBooks()
  const beside = useStandingFold() !== null
  const top = topOfHome(books, beside)
  const room = useFreeHeight()
  // Until the servers have answered there may be books on their way.
  const waits = state === "reading" || (books.length === 0 && refreshing)
  const shelves = useShelves(books).map((shelf) =>
    shelf.id === "currently-reading"
      ? { ...shelf, books: withoutTop(shelf.books, top) }
      : shelf,
  )
  // The page's first view is what scrolls, so that iOS can shrink the large title.
  return (
    <>
      <ScrollView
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
          <SectionSwitch current="books" />
          <SignInAgainCard />
          <PullProblem problem={problem} />
          {state === "failed" ? (
            <InTheRoom>
              <BooksUnread />
            </InTheRoom>
          ) : waits ? (
            <BooksHomeSkeleton />
          ) : books.length === 0 ? (
            <InTheRoom>
              <NoBooksYet />
            </InTheRoom>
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
                    button={shelf.id === "currently-reading"}
                  />
                ) : null,
              )}
            </View>
          )}
        </View>
      </ScrollView>
      <StatusBar verticalBarBehaviorIOS="automatic" />
      <ScreenBar large account title="Home" />
    </>
  )
}
