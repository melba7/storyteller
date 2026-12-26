// LOFI-FORK: the name of the chapter that a book was left in (see FORK.md).
import { type BookWithRelations } from "@/database/books"
import { getHrefChapterTitle } from "@/links"
import {
  AUDIOBOOK_TOC_LOOKAHEAD_SECONDS,
  getAudiobookLocatorPosition,
  getAudiobookTocItemAtPosition,
} from "@/modules/readium/audiobook"
import { isStandaloneAudiobookLocator } from "@/store/locatorFormat"

type Book = Pick<
  BookWithRelations,
  "title" | "position" | "ebook" | "audiobook" | "readaloud"
>

/**
 * The chapter's name from the contents that the phone has, or null: a book that was never opened,
 * a place on a page without an entry, a file that is not on the phone. It never guesses.
 */
export function chapterName(book: Book): string | null {
  const locator = book.position?.locator
  if (!locator?.href) return null
  const manifest = book.audiobook?.manifest
  const files = manifest?.readingOrder ?? []
  const heard = isStandaloneAudiobookLocator(
    locator,
    files.map(({ href }) => href),
  )
  const contents =
    book.readaloud?.epubManifest?.toc ?? book.ebook?.manifest?.toc
  const name = heard
    ? (getAudiobookTocItemAtPosition(
        manifest,
        files.findIndex(({ href }) => href === locator.href),
        getAudiobookLocatorPosition(locator, files) +
          AUDIOBOOK_TOC_LOOKAHEAD_SECONDS,
      )?.title ?? locator.title)
    : contents
      ? (getHrefChapterTitle(locator.href, contents) ?? locator.title)
      : locator.title
  const words = name?.trim()
  // A book in one file often has its own name as the name of that file.
  return words && words !== book.title ? words : null
}
