// LOFI-FORK: Books' half of New (see docs/POLISH-DESIGN.md, FORK.md).
import { StatusBar } from "expo-status-bar"
import { useMemo } from "react"

import { filterRecentlyAdded } from "@/app/(root)/shelf/[type]"
import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { ScreenBar } from "@/podcasts/ScreenBar"
import { SectionHeader } from "@/podcasts/SectionHeader"

import { BooksGrid } from "./BooksGrid"
import { useBooks } from "./useBooks"
import { useNoBooks } from "./useNoBooks"

/**
 * Every book, the newest first. The heading stands where Podcasts has "Latest Episodes". The book Mo
 * is in is on Home and in the mini player, and not here a third time.
 */
export function BooksNew() {
  const noBooks = useNoBooks("Library")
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
        empty={noBooks}
      />
      <StatusBar verticalBarBehaviorIOS="automatic" />
      <ScreenBar large account title="New" />
    </>
  )
}
