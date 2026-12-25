// LOFI-FORK: Books' half of the tab "Library" (see docs/POLISH-DESIGN.md, FORK.md).
import { BooksLibrary } from "@/apple-look/books/BooksLibrary"
import { TabWaiting } from "@/podcasts/TabWaiting"
import { useTabDrawn } from "@/podcasts/useTabDrawn"

/** Its bar and switch at once; the page once seen, or in a quiet moment (modules/podcasts/tabWarm.ts). */
export default function BooksLibraryScreen() {
  return useTabDrawn("(library)") ? (
    <BooksLibrary />
  ) : (
    <TabWaiting half="books" title="Library" shape="rows" more />
  )
}
