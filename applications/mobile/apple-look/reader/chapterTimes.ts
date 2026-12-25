// LOFI-FORK: the times beside the chapters in the reader's contents (see FORK.md).
import { bookChapters } from "@/apple-look/bookPlayer/bookChapters"
import {
  type ReadiumLink,
  type ReadiumManifest,
} from "@/modules/readium/src/Readium.types"
import { formatTime } from "@/modules/podcasts/playbackRules"

/** The entries as they stand under each other, with their parts. */
function inOrder(links: readonly ReadiumLink[] = []): ReadiumLink[] {
  return links.flatMap((link) => [link, ...inOrder(link.children)])
}

/**
 * How long each entry of the contents is heard, as the player's list says it. The audio's own
 * contents are the text's, in the same order, without the entries that nobody reads aloud. An entry
 * without a time is one of those, or a part that starts with its first chapter.
 */
export function chapterTimes(
  toc: readonly ReadiumLink[],
  audio: Pick<ReadiumManifest, "readingOrder" | "toc"> | null | undefined,
): Map<ReadiumLink, string> {
  const files = audio?.readingOrder ?? []
  const chapters = bookChapters({
    toc: inOrder(audio?.toc).map(({ href, title }) => ({
      href,
      ...(title !== undefined && { title }),
    })),
    readingOrder: files,
    tracks: files.map(({ href, title, duration = 0 }) => ({
      relativeUri: href,
      title: title ?? "",
      duration,
    })),
  })
  const times = new Map<ReadiumLink, string>()
  let next = 0
  for (const link of inOrder(toc)) {
    const chapter = chapters[next]
    if (!chapter || chapter.title !== link.title) continue
    next += 1
    if (chapter.length !== null) times.set(link, formatTime(chapter.length))
  }
  return times
}
