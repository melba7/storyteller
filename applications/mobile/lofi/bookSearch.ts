// LOFI-FORK: finding words in a book (see FORK.md).
//
// Pure rules. The listener types a few words they remember. They are looked for as they stand; when
// they stand nowhere in a row, places where all of them are near each other are shown instead.
// What comes after the listener's place is told apart, because a find there can give away the story.
import { getHrefChapterTitle } from "@/links"
import { queryWords } from "@/modules/podcasts/fuzzySearch"
import {
  type ReadiumClip,
  type ReadiumLink,
  type ReadiumLocator,
} from "@/modules/readium/src/Readium.types"
import { normalizeResourceHref } from "@/store/locatorFormat"

import { type ChapterText, chapterText, foldText } from "./bookText"

/** One page of the book with its words cut up for the search (see bookText.ts). */
export type SearchChapter = ChapterText & {
  href: string
  folded: string
  from: Uint32Array
}

/** A place where the words stand. All numbers but `chapter` are letters of the chapter's text. */
export type Found = {
  chapter: number
  at: number
  end: number
  /** The found words themselves. */
  marks: [start: number, end: number][]
}

/** The sentence that is read now, or the page when the reader told the place. */
export type Place = {
  chapter: number
  at: number
  end: number
  /** How far off `at` may be. Pictures take pages too, so a part of the pages is not that of the text. */
  off?: number
}

/** How many letters may lie between the first and the last of the words. */
const NEAR = 160
/** About how many letters a page has, with the text at its normal size. */
const PAGE = 1500
/** How much of the text is shown before and after what was found. */
const BEFORE = 60
const AFTER = 120

/** Languages written without spaces: a word can start anywhere in them. */
const UNSPACED = /^[\u0e00-\u0eff\u1000-\u109f\u3040-\u30ff\u3400-\u9fff]/

export function searchChapter(href: string, page: string): SearchChapter {
  const read = chapterText(page)
  return { href, ...read, ...foldText(read.text) }
}

/** The title of each page. One without its own belongs to the chapter of the page before it. */
export function chapterTitles(
  chapters: readonly SearchChapter[],
  contents: ReadiumLink[],
): string[] {
  let title = ""
  return chapters.map(({ href }) => {
    title = getHrefChapterTitle(href, contents) ?? title
    return title
  })
}

/** A page's sentences that are read aloud, by their ids. */
export function spokenClips(
  clips: readonly ReadiumClip[] | null | undefined,
  href: string,
): Map<string, ReadiumClip> {
  const page = normalizeResourceHref(href)
  const spoken = new Map<string, ReadiumClip>()
  for (const clip of clips ?? []) {
    if (normalizeResourceHref(clip.textResource) === page) {
      spoken.set(clip.fragmentId.split(/#|%23/).at(-1)!, clip)
    }
  }
  return spoken
}

/** Where `words` start in the folded text. The last one may still go on: it is being typed. */
function starts(folded: string, words: string): number[] {
  const space = UNSPACED.test(words) ? "" : " "
  const wanted = space + words
  const found: number[] = []
  for (
    let i = folded.indexOf(wanted);
    i !== -1;
    i = folded.indexOf(wanted, i + 1)
  ) {
    found.push(i + space.length)
  }
  return found
}

type Finds = Omit<Found, "chapter">[]

function markAt({ from }: SearchChapter, start: number, length: number) {
  return [from[start]!, from[start + length - 1]! + 1] as [number, number]
}

function inARow(chapter: SearchChapter, words: readonly string[]): Finds {
  const wanted = words.join(" ")
  return starts(chapter.folded, wanted).map((start) => {
    const mark = markAt(chapter, start, wanted.length)
    return { at: mark[0], end: mark[1], marks: [mark] }
  })
}

/** The shortest stretches that hold every word, none longer than `NEAR`, none over another. */
function nearEachOther(
  chapter: SearchChapter,
  words: readonly string[],
): Finds {
  const all = words
    .flatMap((word, index) =>
      starts(chapter.folded, word).map((start) => ({ start, word, index })),
    )
    .sort((a, b) => a.start - b.start)
  const finds: Finds = []
  let seen = words.map(() => 0)
  let missing = words.length
  let left = 0
  for (const [right, last] of all.entries()) {
    if (seen[last.index]!++ === 0) missing -= 1
    while (missing === 0) {
      const first = all[left]!
      if (seen[first.index]! === 1) {
        if (last.start - first.start <= NEAR) {
          const marks = all
            .slice(left, right + 1)
            .map(({ start, word }) => markAt(chapter, start, word.length))
          finds.push({
            at: marks[0]![0],
            end: Math.max(...marks.map(([, end]) => end)),
            marks,
          })
          left = right + 1
          seen = words.map(() => 0)
          missing = words.length
          break
        }
        missing = 1
      }
      seen[first.index]! -= 1
      left += 1
    }
  }
  return finds
}

export function findInBook(
  chapters: readonly SearchChapter[],
  query: string,
  limit = 300,
): Found[] {
  const words = [...new Set(queryWords(query))]
  const look = (rule: typeof inARow, wanted: readonly string[]) => {
    const found: Found[] = []
    for (const [chapter, each] of chapters.entries()) {
      for (const find of rule(each, wanted)) found.push({ chapter, ...find })
      if (found.length >= limit) break
    }
    return found.slice(0, limit)
  }
  if (words.length === 0) return []
  const row = look(inARow, queryWords(query))
  return row.length > 0 || words.length === 1 ? row : look(nearEachOther, words)
}

/** The line shown for a find: a few words before and after, with the found ones told apart. */
export function foundParts(
  { text }: SearchChapter,
  { at, end, marks }: Found,
): { text: string; found: boolean }[] {
  let start = Math.max(0, at - BEFORE)
  if (start > 0) {
    const space = text.indexOf(" ", start)
    if (space !== -1 && space < at) start = space + 1
  }
  let stop = Math.min(text.length, end + AFTER)
  if (stop < text.length) {
    const space = text.lastIndexOf(" ", stop)
    if (space > end) stop = space
  }
  const parts: { text: string; found: boolean }[] = []
  let read = start
  for (const [from, to] of marks) {
    if (from < read) continue
    if (from > read) parts.push({ text: text.slice(read, from), found: false })
    parts.push({ text: text.slice(from, to), found: true })
    read = to
  }
  if (read < stop) parts.push({ text: text.slice(read, stop), found: false })
  if (start > 0) parts.unshift({ text: "\u2026", found: false })
  if (stop < text.length) parts.push({ text: "\u2026", found: false })
  return parts
}

/**
 * Where the listener is. Null for a page that is not one of the book's. `scale` is the size of the
 * reader's text: with large letters, a page has few of them.
 */
export function placeInBook(
  chapters: readonly SearchChapter[],
  locator: ReadiumLocator | undefined,
  scale = 1,
): Place | null {
  if (!locator) return { chapter: 0, at: 0, end: 0 }
  const href = normalizeResourceHref(locator.href)
  const index = chapters.findIndex(
    (each) => normalizeResourceHref(each.href) === href,
  )
  const chapter = chapters[index]
  if (!chapter) return null
  const { text, ids } = chapter
  const page = PAGE / scale ** 2
  const now = ids.find(({ id }) => id === locator.locations?.fragments?.[0])
  if (now) {
    const next = ids.find(({ at }) => at > now.at)
    const end = next?.at ?? text.length
    // The reader tells the first sentence of its page, and the rest is on the screen as well. Its
    // places have the number of a position, the voice's don't.
    const seen = locator.locations?.position === undefined ? 0 : now.at + page
    return { chapter: index, at: now.at, end: Math.max(end, seen) }
  }
  const at = Math.round((locator.locations?.progression ?? 0) * text.length)
  const off = Math.min(text.length / 10, 6 * PAGE)
  return { chapter: index, at, end: at + page, off }
}

export function isLater(found: Found, place: Place | null): boolean {
  if (place === null) return false
  if (found.chapter !== place.chapter) return found.chapter > place.chapter
  return found.at >= place.end
}

/** Whether the listener is still where a find led them, and has not read on from there. */
export function stillAt(find: Found | null, place: Place | null): boolean {
  if (!find || find.chapter !== place?.chapter) return false
  return Math.abs(place.at - find.at) < Math.max(2 * PAGE, place.off ?? 0)
}

/**
 * How far the listener has read. While they try one find after the other, that is where they were
 * `before` the first: a look back or ahead makes nothing unread or read.
 */
export function readSoFar(
  find: Found | null,
  place: Place | null,
  before: Place | null,
): Place | null {
  return before && stillAt(find, place) ? before : place
}

/** The part of the whole book that lies before a part of a page, if the `positions` tell it. */
export function inWholeBook(
  href: string,
  progression: number,
  positions: readonly ReadiumLocator[],
): { totalProgression?: number } {
  const page = normalizeResourceHref(href)
  const onPage = positions.map(
    (each) => normalizeResourceHref(each.href) === page,
  )
  const first = onPage.indexOf(true)
  const next = onPage.indexOf(false, first)
  const start = positions[first]?.locations?.totalProgression
  const stop = positions[next]?.locations?.totalProgression ?? 1
  if (start === undefined) return {}
  return { totalProgression: start + progression * (stop - start) }
}

/**
 * Where a tap on a find goes. A sentence that is read aloud (`spoken` has its id) leads the voice
 * and the page there; without a voice the page looks for the words themselves.
 */
export function foundLocator(
  { href, text, ids }: SearchChapter,
  { at, end }: Found,
  positions: readonly ReadiumLocator[],
  spoken: { has(id: string): boolean },
): ReadiumLocator {
  const sentence = ids.findLast((each) => each.at <= at && spoken.has(each.id))
  const progression = (sentence?.at ?? at) / Math.max(1, text.length)
  return {
    href,
    type: "application/xhtml+xml",
    locations: {
      ...(sentence ? { fragments: [sentence.id] } : {}),
      progression,
      ...inWholeBook(href, progression, positions),
    },
    ...(sentence
      ? {}
      : {
          text: {
            before: text.slice(Math.max(0, at - BEFORE), at),
            highlight: text.slice(at, end),
            after: text.slice(end, end + BEFORE),
          },
        }),
  }
}
