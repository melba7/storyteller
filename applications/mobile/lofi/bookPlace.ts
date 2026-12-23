// LOFI-FORK: places in a book that name no sentence (see FORK.md).
//
// An entry of the contents leads to a page, or to a spot in it (`part.xhtml#two`), and a place
// from the slider, an audiobook or another device is a part of a page. The voice only knows
// sentences: it stayed where it was, and its next sentence led the page back there. The reader's
// answer for an entry also lacks the place in the whole book, so the percent fell to 0.
import {
  type BookWithRelations,
  getOverlayClipsForBook,
  getPositionsForBook,
} from "@/database/books"
import { getResource, locateLink } from "@/modules/readium"
import {
  type ReadiumClip,
  type ReadiumLink,
  type ReadiumLocator,
} from "@/modules/readium/src/Readium.types"
import {
  firstClipInResource,
  normalizeResourceHref,
} from "@/store/locatorFormat"

import { inWholeBook, spokenClips } from "./bookSearch"
import { type ChapterText, chapterText } from "./bookText"

type Format = "ebook" | "readaloud" | "audiobook"

/** A second of the audio: the start of a sentence, or of the whole audio. */
type Spoken = Pick<ReadiumClip, "relativeUrl" | "start">

/** The words of the page that a place is on, or null when the page can't be read. */
async function pageOf(
  book: BookWithRelations,
  format: Format,
  { href }: ReadiumLocator,
): Promise<ChapterText | null> {
  const manifest =
    format === "readaloud" ? book.readaloud?.epubManifest : book.ebook?.manifest
  try {
    const link = manifest?.readingOrder.find(
      (each) =>
        normalizeResourceHref(each.href) === normalizeResourceHref(href),
    )
    return link ? chapterText(await getResource(book.uuid, link)) : null
  } catch {
    return null
  }
}

/**
 * Where an entry of the contents leads, with its part of the page and of the whole book. A heading
 * without a page of its own ("Part One") leads to its first chapter. Null for a dead end: `null`
 * as the book's place was the end of the book, which opened no more.
 */
export async function contentsPlace(
  book: BookWithRelations,
  format: Format,
  link: ReadiumLink,
): Promise<ReadiumLocator | null> {
  const told: ReadiumLocator | null = await locateLink(book.uuid, link)
  if (!told) {
    const first = link.children?.[0]
    return first ? contentsPlace(book, format, first) : null
  }
  if (format === "audiobook") return told
  const spot = told.locations?.fragments?.[0]
  const page = spot === undefined ? null : await pageOf(book, format, told)
  // A spot with no words after it is a picture's, mostly alone on its page.
  const at = page?.ids.find(({ id }) => id === spot)?.at ?? 0
  const progression =
    told.locations?.progression ?? at / Math.max(1, page?.text.length ?? 0)
  const positions = await getPositionsForBook(book.uuid, format)
  return {
    ...told,
    locations: {
      ...told.locations,
      progression,
      ...inWholeBook(told.href, progression, positions ?? []),
    },
  }
}

/** Where the voice goes on when a page is not read aloud, like a title page or a map. */
function afterPage(
  book: BookWithRelations,
  clips: readonly ReadiumClip[],
  href: string,
): Spoken | null {
  const firsts = new Map<string, ReadiumClip>()
  for (const clip of clips) {
    const page = normalizeResourceHref(clip.textResource)
    if (!firsts.has(page)) firsts.set(page, clip)
  }
  // An audiobook plays: it has no sentences, and the read-aloud files are not its own.
  if (firsts.size === 0) return null
  const pages = (book.readaloud?.epubManifest?.readingOrder ?? []).map((each) =>
    normalizeResourceHref(each.href),
  )
  const here = pages.indexOf(normalizeResourceHref(href))
  if (here === -1) return null
  // Before the first sentence lies the start of the audio, with what is said before the book.
  const start = book.readaloud?.audioManifest?.readingOrder[0]
  if (start && !pages.slice(0, here).some((page) => firsts.has(page))) {
    return { relativeUrl: start.href, start: 0 }
  }
  const next = pages.slice(here).find((page) => firsts.has(page))
  return next === undefined ? null : firsts.get(next)!
}

/**
 * The sentence that the voice goes on with at a place that names none: the next one after a spot,
 * the one that stands at a part of the page, or else the first of the page.
 */
export async function sentenceFrom(
  book: BookWithRelations,
  place: ReadiumLocator,
  known?: ReadiumClip[],
): Promise<Spoken | null> {
  const clips = known ?? (await getOverlayClipsForBook(book.uuid)) ?? []
  const first = firstClipInResource(clips, place.href)
  if (!first) return afterPage(book, clips, place.href)
  const { fragments, progression = 0 } = place.locations ?? {}
  if (!fragments?.length && progression === 0) return first
  const page = await pageOf(book, "readaloud", place)
  if (!page) return first
  const spoken = spokenClips(clips, place.href)
  const sentences = page.ids.filter(({ id }) => spoken.has(id))
  const spot = page.ids.find(({ id }) => id === fragments?.[0])
  const sentence = spot
    ? (sentences.find(({ at }) => at >= spot.at) ?? sentences.at(-1))
    : sentences.findLast(({ at }) => at <= progression * page.text.length)
  return (sentence && spoken.get(sentence.id)) ?? first
}
