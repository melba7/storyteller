// LOFI-FORK: the bookcase while one looks for a book (see docs/PLAN.md BS5, FORK.md).
import { type BookcaseShelf } from "./bookcase"

/**
 * While a search shows only some books, the shelves that hold one of them come first, so that what
 * was found is on the screen and not under three empty planks. The others stay under them: a book
 * that was found can be put there.
 */
export function shelvesFoundFirst<B>(
  shelves: readonly BookcaseShelf<B>[],
): BookcaseShelf<B>[] {
  const holds = ({ items }: BookcaseShelf<B>) =>
    items.some((item) => item.type === "book")
  return [...shelves.filter(holds), ...shelves.filter((it) => !holds(it))]
}
