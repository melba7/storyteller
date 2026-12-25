// LOFI-FORK: Books' half of the tab "Home" (see docs/POLISH-DESIGN.md, FORK.md).
import { BooksHomeSkeleton } from "@/apple-look/BooksHomeSkeleton"
import { BooksHome } from "@/apple-look/books/BooksHome"
import { TabWaiting } from "@/podcasts/TabWaiting"
import { useTabDrawn } from "@/podcasts/useTabDrawn"

/** Its bar and switch at once; the page once seen, or in a quiet moment (modules/podcasts/tabWarm.ts). */
export default function BooksHomeScreen() {
  return useTabDrawn("(home)") ? (
    <BooksHome />
  ) : (
    <TabWaiting half="books" title="Home">
      <BooksHomeSkeleton />
    </TabWaiting>
  )
}
