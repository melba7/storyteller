// LOFI-FORK: what a tile and a row of a book show and do (see FORK.md).
import { bookHref } from "@/apple-look/bookRoutes"
import { useShownProgress } from "@/apple-look/useShownProgress"
import { type BookWithRelations } from "@/database/books"
import { useAvailableFormats } from "@/hooks/useAvailableFormats"
import { useListStatusesQuery } from "@/store/localApi"

import { bookMenu } from "./bookMenu"
import { carryOn } from "./carryOn"
import { type About, kindOf, tileWords } from "./tileWords"
import { useBookActions } from "./useBookActions"

/** `tab` comes from `useBookTab()`, `about` is what the page's title names. */
export function useBookFacts(
  book: BookWithRelations,
  tab: readonly string[],
  about?: About,
) {
  const { data: statuses = [] } = useListStatusesQuery()
  const available = useAvailableFormats(book)
  const act = useBookActions(book)
  const progress = useShownProgress(book)
  const words = tileWords(book, progress, about)
  const kind = kindOf(book)
  const spoken = [words.said ?? words.text, kind].filter(Boolean).join(", ")
  return {
    words,
    /** Whether it can be heard, for the small mark on a tile. */
    kind,
    /** The way the button goes on. Without one the book is not on the phone. */
    now: carryOn(book)?.now,
    /** How much of the book is behind Mo, for the button's ring. */
    part: progress?.fraction ?? null,
    /** The page that a tap opens, and the menu that opens on holding. */
    link: {
      href: bookHref(tab, book.uuid),
      entries: bookMenu(book, { statuses, available }),
      onSelect: act,
    },
    /** VoiceOver reads the title, the line under it and what the book is as one. */
    said: {
      accessibilityRole: "link" as const,
      accessibilityLabel: `Open details for ${book.title}`,
      ...(spoken ? { accessibilityValue: { text: spoken } } : {}),
    },
  }
}
