// LOFI-FORK: reading the words of an open book for the search (see FORK.md).
import { getResource } from "@/modules/readium"
import { type ReadiumLink } from "@/modules/readium/src/Readium.types"
import { type UUID } from "@/uuid"

import { type SearchChapter, searchChapter } from "./bookSearch"

/** The words of the last book that was searched: a second search finds them ready. */
let last: { key: string; chapters: Promise<SearchChapter[]> } | null = null

async function read(bookUuid: UUID, links: readonly ReadiumLink[]) {
  const chapters: SearchChapter[] = []
  for (const link of links) {
    if (link.type && !link.type.includes("html")) continue
    try {
      // One page at a time, so typing and the player go on between them.
      const page = await getResource(bookUuid, link)
      chapters.push(searchChapter(link.href, page))
    } catch {
      // A page that the book lists but does not have: the others are searched without it.
    }
  }
  return chapters
}

/** The pages of a book that is open, in its order. Empty when none could be read. */
export function readBookText(
  bookUuid: UUID,
  format: "ebook" | "readaloud",
  links: readonly ReadiumLink[],
): Promise<SearchChapter[]> {
  const key = `${bookUuid} ${format}`
  if (last?.key === key) return last.chapters
  const mine = { key, chapters: read(bookUuid, links) }
  last = mine
  return mine.chapters.then((chapters) => {
    if (chapters.length === 0 && last === mine) last = null
    return chapters
  })
}
