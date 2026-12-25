// LOFI-FORK: Books' half of New (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { LibraryBig } from "lucide-react-native"
import { useMemo } from "react"
import { View } from "react-native"

import { filterRecentlyAdded } from "@/app/(root)/shelf/[type]"
import { CardSkeleton } from "@/apple-look/BooksHomeSkeleton"
import { ContinueCard } from "@/apple-look/ContinueCard"
import { PageTitle } from "@/apple-look/PageTitle"
import { SectionHeader } from "@/apple-look/SectionHeader"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { SPACE } from "@/apple-look/look"
import { ACCOUNT_SERVER_HREF } from "@/apple-look/settings/places"
import { pushOnce } from "@/modules/podcasts/routes"
import { ScreenBar } from "@/podcasts/ScreenBar"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { BooksGrid } from "./BooksGrid"
import { useBooks } from "./useBooks"

/** The book Mo is in, then every book, the newest first. */
export function BooksNew() {
  const router = useRouter()
  const { left, right } = usePageFrame()
  const { books, state } = useBooks()
  const newest = useMemo(() => filterRecentlyAdded(books), [books])
  return (
    <>
      <BooksGrid
        books={newest}
        count={false}
        header={
          <>
            <PageTitle account>New</PageTitle>
            <View className="gap-4 pt-1">
              <SectionSwitch current="books" />
              {state === "reading" ? (
                <CardSkeleton />
              ) : (
                <ContinueCard books={books} />
              )}
              {state === "failed" ||
              (state === "read" && !newest.length) ? null : (
                <View
                  style={{
                    paddingLeft: left,
                    paddingRight: right,
                    paddingTop: SPACE.underCard - 16,
                    paddingBottom: SPACE.underHeading,
                  }}
                >
                  <SectionHeader title="Recently Added" />
                </View>
              )}
            </View>
          </>
        }
        empty={{
          icon: LibraryBig,
          title: "No Books Yet",
          body: "They come from your Storyteller server. Library can also import a book from your files.",
          action: {
            label: "Connect a Server",
            onPress: () => pushOnce(router, ACCOUNT_SERVER_HREF),
          },
        }}
      />
      <StatusBar verticalBarBehaviorIOS="automatic" />
      <ScreenBar large account title="New" />
    </>
  )
}
