// LOFI-FORK: Books' half of the tab "Search" (see docs/POLISH-DESIGN.md, FORK.md).
import { BooksSearch } from "@/apple-look/books/BooksSearch"

/**
 * Drawn at once, unlike the other tabs (podcasts/useTabDrawn.ts): it is a light page, and iOS sets
 * up a tab's bar, here with the search field, when the tab is first shown.
 */
export default function BooksSearchScreen() {
  return <BooksSearch />
}
