// LOFI-FORK: Books' half of New (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { LibraryBig } from "lucide-react-native"
import { useMemo } from "react"

import { filterRecentlyAdded } from "@/app/(root)/shelf/[type]"
import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { ACCOUNT_SERVER_HREF } from "@/apple-look/settings/places"
import { pushOnce } from "@/modules/podcasts/routes"
import { ScreenBar } from "@/podcasts/ScreenBar"
import { SectionHeader } from "@/podcasts/SectionHeader"

import { BooksGrid } from "./BooksGrid"
import { useBooks } from "./useBooks"

/**
 * Every book, the newest first. The heading stands where Podcasts has "Latest Episodes". The book Mo
 * is in is on Home and in the mini player, and not here a third time.
 */
export function BooksNew() {
  const router = useRouter()
  const { books, state } = useBooks()
  const newest = useMemo(() => filterRecentlyAdded(books), [books])
  const nothing = state === "failed" || (state === "read" && !newest.length)
  return (
    <>
      <BooksGrid
        books={newest}
        count={false}
        header={
          <>
            <PageTitle account>New</PageTitle>
            <SectionSwitch current="books" />
            {nothing ? null : <SectionHeader first title="Recently Added" />}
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
