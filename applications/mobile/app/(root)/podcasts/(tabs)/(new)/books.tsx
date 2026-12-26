// LOFI-FORK: Books' half of the tab "New" (see docs/POLISH-DESIGN.md, FORK.md).
import { BooksNew } from "@/apple-look/books/BooksNew"
import { TabWaiting } from "@/podcasts/TabWaiting"
import { useTabDrawn } from "@/podcasts/useTabDrawn"

/** Its bar and switch at once; the page once seen, or in a quiet moment (modules/podcasts/tabWarm.ts). */
export default function BooksNewScreen() {
  return useTabDrawn("(new)") ? (
    <BooksNew />
  ) : (
    <TabWaiting half="books" title="New" />
  )
}
